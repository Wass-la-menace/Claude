import { Router, Request, Response } from 'express';
import db from '../db';
import { requireAuth, JwtPayload } from '../auth';

const router = Router();
router.use(requireAuth);

// Get my todo list (valideur)
router.get('/my', (req: Request, res: Response) => {
  const user = (req as any).user as JwtPayload;

  const rows = db.prepare(`
    SELECT v.*, p.*,
           v.id as validation_id,
           v.decision as v_decision,
           v.rational as v_rational,
           v.is_validated as v_is_validated,
           v.saved_at as v_saved_at,
           v.validated_at as v_validated_at,
           v.function as v_function
    FROM validations v
    JOIN products p ON v.product_id = p.id
    WHERE v.user_id = ? AND v.is_validated = 0
    ORDER BY p.created_at DESC
  `).all(user.id) as any[];

  const result = rows.map((r) => ({
    validationId: r.validation_id,
    decision: r.v_decision,
    rational: r.v_rational,
    isValidated: r.v_is_validated,
    savedAt: r.v_saved_at,
    validatedAt: r.v_validated_at,
    function: r.v_function,
    product: {
      id: r.product_id,
      requestor: r.requestor,
      request_date: r.request_date,
      gmid_code: r.gmid_code,
      gmid_description: r.gmid_description,
      go_bi_confirmed: r.go_bi_confirmed,
      go_gm_confirmed: r.go_gm_confirmed,
      country: r.country,
      business_rational: r.business_rational,
      sales_recovery_plan: r.sales_recovery_plan,
      region: r.region,
      api: r.api,
      manufacturing_site: r.manufacturing_site,
      product_family: r.product_family,
      ns_y: r.ns_y,
      vol_y: r.vol_y,
      dm_y: r.dm_y,
      veeva_link: r.veeva_link,
      ma_withdrawn: r.ma_withdrawn,
      global_local_inn: r.global_local_inn,
      status: r.status,
      batch_id: r.batch_id,
    },
  }));

  res.json(result);
});

// Get awaiting_final products for Simply users
router.get('/awaiting-final', (req: Request, res: Response) => {
  const user = (req as any).user as JwtPayload;
  if (user.function !== 'Simply' && user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const products = db.prepare(`
    SELECT p.* FROM products p
    WHERE p.status = 'awaiting_final'
    ORDER BY p.created_at DESC
  `).all() as any[];

  const result = products.map((p) => {
    const validations = db.prepare(`
      SELECT v.*, u.name as user_name FROM validations v
      JOIN users u ON v.user_id = u.id
      WHERE v.product_id = ?
    `).all(p.id) as any[];

    const allApproved = validations.length > 0 && validations.every((v) => v.decision === 'approved');
    const suggestedDecision = allApproved ? 'approved' : 'rejected';

    const finalDecision = db.prepare('SELECT * FROM final_decisions WHERE product_id = ?').get(p.id);

    return { ...p, validations, suggestedDecision, finalDecision: finalDecision || null };
  });

  res.json(result);
});

// Save validation (without marking as validated)
router.put('/:id/save', (req: Request, res: Response) => {
  const user = (req as any).user as JwtPayload;
  const { decision, rational } = req.body;

  const validation = db.prepare('SELECT * FROM validations WHERE id = ?').get(req.params.id) as any;
  if (!validation) { res.status(404).json({ error: 'Not found' }); return; }
  if (validation.user_id !== user.id) { res.status(403).json({ error: 'Forbidden' }); return; }

  db.prepare(
    'UPDATE validations SET decision=?, rational=?, saved_at=datetime(\'now\') WHERE id=?'
  ).run(decision || 'pending', rational || null, req.params.id);

  // Update product status to in_progress if it's pending
  db.prepare(
    'UPDATE products SET status=\'in_progress\' WHERE id=? AND status=\'pending\''
  ).run(validation.product_id);

  res.json({ message: 'Saved' });
});

// Validate (mark as validated)
router.put('/:id/validate', (req: Request, res: Response) => {
  const user = (req as any).user as JwtPayload;
  const { decision, rational } = req.body;

  if (!decision || decision === 'pending') {
    res.status(400).json({ error: 'A decision (approved/rejected) is required to validate' });
    return;
  }

  const validation = db.prepare('SELECT * FROM validations WHERE id = ?').get(req.params.id) as any;
  if (!validation) { res.status(404).json({ error: 'Not found' }); return; }
  if (validation.user_id !== user.id) { res.status(403).json({ error: 'Forbidden' }); return; }

  if (decision === 'rejected' && !rational) {
    res.status(400).json({ error: 'Rational is required when rejecting' });
    return;
  }

  db.prepare(
    'UPDATE validations SET decision=?, rational=?, is_validated=1, saved_at=datetime(\'now\'), validated_at=datetime(\'now\') WHERE id=?'
  ).run(decision, rational || null, req.params.id);

  // Update product status to in_progress
  db.prepare(
    'UPDATE products SET status=\'in_progress\' WHERE id=? AND status=\'pending\''
  ).run(validation.product_id);

  // Check if all validations for this product are now validated
  const allValidations = db.prepare(
    'SELECT is_validated FROM validations WHERE product_id = ?'
  ).all(validation.product_id) as any[];

  const allDone = allValidations.every((v) => v.is_validated);
  if (allDone && allValidations.length > 0) {
    db.prepare('UPDATE products SET status=\'awaiting_final\' WHERE id=?').run(validation.product_id);
  }

  res.json({ message: 'Validated' });
});

// Submit final decision (Simply users)
router.post('/final/:productId', (req: Request, res: Response) => {
  const user = (req as any).user as JwtPayload;
  if (user.function !== 'Simply' && user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const { decision, comments } = req.body;
  if (!decision || !['approved', 'rejected'].includes(decision)) {
    res.status(400).json({ error: 'decision must be approved or rejected' });
    return;
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.productId) as any;
  if (!product) { res.status(404).json({ error: 'Product not found' }); return; }
  if (product.status !== 'awaiting_final') {
    res.status(400).json({ error: 'Product is not awaiting final decision' });
    return;
  }

  // Upsert final decision
  db.prepare(`
    INSERT INTO final_decisions (product_id, user_id, decision, comments, validated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(product_id) DO UPDATE SET
      user_id=excluded.user_id,
      decision=excluded.decision,
      comments=excluded.comments,
      validated_at=excluded.validated_at
  `).run(req.params.productId, user.id, decision, comments || null);

  db.prepare('UPDATE products SET status=\'completed\' WHERE id=?').run(req.params.productId);

  res.json({ message: 'Final decision submitted' });
});

export default router;
