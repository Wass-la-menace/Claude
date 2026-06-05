import { Router, Request, Response } from 'express';
import db from '../db';
import { requireAuth, requireRole } from '../auth';

const router = Router();
router.use(requireAuth);

// Get all routing rules
router.get('/', (req: Request, res: Response) => {
  const rules = db.prepare(`
    SELECT sr.*, u.name as user_name, u.email as user_email
    FROM stakeholder_routing sr
    JOIN users u ON sr.user_id = u.id
    ORDER BY sr.function, sr.id
  `).all();
  res.json(rules);
});

// Create routing rule
router.post('/', requireRole('admin'), (req: Request, res: Response) => {
  const { function: fn, region, api, global_local_inn, product_family, manufacturing_site, user_id } = req.body;
  if (!fn || !user_id) {
    res.status(400).json({ error: 'function and user_id required' });
    return;
  }

  const result = db.prepare(`
    INSERT INTO stakeholder_routing (function, region, api, global_local_inn, product_family, manufacturing_site, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(fn, region || null, api || null, global_local_inn || null, product_family || null, manufacturing_site || null, user_id);

  const rule = db.prepare(`
    SELECT sr.*, u.name as user_name, u.email as user_email
    FROM stakeholder_routing sr JOIN users u ON sr.user_id = u.id
    WHERE sr.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json(rule);
});

// Update routing rule
router.put('/:id', requireRole('admin'), (req: Request, res: Response) => {
  const { function: fn, region, api, global_local_inn, product_family, manufacturing_site, user_id } = req.body;

  const existing = db.prepare('SELECT * FROM stakeholder_routing WHERE id = ?').get(req.params.id) as any;
  if (!existing) { res.status(404).json({ error: 'Not found' }); return; }

  db.prepare(`
    UPDATE stakeholder_routing
    SET function=?, region=?, api=?, global_local_inn=?, product_family=?, manufacturing_site=?, user_id=?
    WHERE id=?
  `).run(
    fn ?? existing.function,
    region !== undefined ? region || null : existing.region,
    api !== undefined ? api || null : existing.api,
    global_local_inn !== undefined ? global_local_inn || null : existing.global_local_inn,
    product_family !== undefined ? product_family || null : existing.product_family,
    manufacturing_site !== undefined ? manufacturing_site || null : existing.manufacturing_site,
    user_id ?? existing.user_id,
    req.params.id
  );

  const rule = db.prepare(`
    SELECT sr.*, u.name as user_name, u.email as user_email
    FROM stakeholder_routing sr JOIN users u ON sr.user_id = u.id
    WHERE sr.id = ?
  `).get(req.params.id);

  res.json(rule);
});

// Delete routing rule
router.delete('/:id', requireRole('admin'), (req: Request, res: Response) => {
  const result = db.prepare('DELETE FROM stakeholder_routing WHERE id = ?').run(req.params.id);
  if (result.changes === 0) { res.status(404).json({ error: 'Not found' }); return; }
  res.json({ message: 'Deleted' });
});

export default router;
