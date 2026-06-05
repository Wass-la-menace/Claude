import { Router, Request, Response } from 'express';
import db from '../db';
import { requireAuth } from '../auth';
import { JwtPayload } from '../auth';

const router = Router();
router.use(requireAuth);

// Get all products with validation status per function
router.get('/', (req: Request, res: Response) => {
  const products = db.prepare('SELECT * FROM products ORDER BY created_at DESC').all() as any[];

  const functions = ['Global RGM', 'Science Hub', 'M&S', 'Alliance', 'ARMS', 'Finance'];

  const result = products.map((p) => {
    const funcStatuses: Record<string, string> = {};
    for (const fn of functions) {
      // Get validations for this product+function
      const vals = db.prepare(
        'SELECT decision, is_validated FROM validations WHERE product_id = ? AND function = ?'
      ).all(p.id, fn) as any[];

      if (vals.length === 0) {
        funcStatuses[fn] = 'n/a';
      } else {
        const allValidated = vals.every((v) => v.is_validated);
        if (!allValidated) {
          funcStatuses[fn] = 'pending';
        } else {
          const hasRejected = vals.some((v) => v.decision === 'rejected');
          funcStatuses[fn] = hasRejected ? 'rejected' : 'approved';
        }
      }
    }

    const finalDecision = db.prepare('SELECT * FROM final_decisions WHERE product_id = ?').get(p.id) as any;

    return { ...p, funcStatuses, finalDecision: finalDecision || null };
  });

  res.json(result);
});

// Get single product
router.get('/:id', (req: Request, res: Response) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as any;
  if (!product) { res.status(404).json({ error: 'Not found' }); return; }

  const validations = db.prepare(
    `SELECT v.*, u.name as user_name, u.email as user_email
     FROM validations v JOIN users u ON v.user_id = u.id
     WHERE v.product_id = ?`
  ).all(req.params.id);

  const finalDecision = db.prepare('SELECT * FROM final_decisions WHERE product_id = ?').get(req.params.id);

  res.json({ ...product, validations, finalDecision: finalDecision || null });
});

export default router;
