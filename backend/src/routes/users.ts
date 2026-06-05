import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db';
import { requireAuth, requireRole } from '../auth';

const router = Router();

router.use(requireAuth);

// List all users
router.get('/', requireRole('admin'), (_req: Request, res: Response) => {
  const users = db.prepare('SELECT id, email, name, role, function, created_at FROM users ORDER BY id').all();
  res.json(users);
});

// Get single user
router.get('/:id', requireRole('admin'), (req: Request, res: Response) => {
  const user = db.prepare('SELECT id, email, name, role, function, created_at FROM users WHERE id = ?').get(req.params.id) as any;
  if (!user) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(user);
});

// Create user
router.post('/', requireRole('admin'), (req: Request, res: Response) => {
  const { email, name, password, role, function: fn } = req.body;
  if (!email || !name || !password || !role) {
    res.status(400).json({ error: 'email, name, password, role required' });
    return;
  }
  const hash = bcrypt.hashSync(password, 10);
  try {
    const result = db.prepare(
      'INSERT INTO users (email, name, password_hash, role, function) VALUES (?, ?, ?, ?, ?)'
    ).run(email, name, hash, role, fn || null);
    const user = db.prepare('SELECT id, email, name, role, function, created_at FROM users WHERE id = ?').get(result.lastInsertRowid) as any;
    res.status(201).json(user);
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) {
      res.status(409).json({ error: 'Email already exists' });
    } else {
      res.status(500).json({ error: e.message });
    }
  }
});

// Update user
router.put('/:id', requireRole('admin'), (req: Request, res: Response) => {
  const { email, name, password, role, function: fn } = req.body;
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as any;
  if (!existing) { res.status(404).json({ error: 'Not found' }); return; }

  const newHash = password ? bcrypt.hashSync(password, 10) : existing.password_hash;
  try {
    db.prepare(
      'UPDATE users SET email=?, name=?, password_hash=?, role=?, function=? WHERE id=?'
    ).run(email ?? existing.email, name ?? existing.name, newHash, role ?? existing.role, fn !== undefined ? fn : existing.function, req.params.id);
    const user = db.prepare('SELECT id, email, name, role, function, created_at FROM users WHERE id = ?').get(req.params.id);
    res.json(user);
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) {
      res.status(409).json({ error: 'Email already exists' });
    } else {
      res.status(500).json({ error: e.message });
    }
  }
});

// Delete user
router.delete('/:id', requireRole('admin'), (req: Request, res: Response) => {
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (result.changes === 0) { res.status(404).json({ error: 'Not found' }); return; }
  res.json({ message: 'Deleted' });
});

export default router;
