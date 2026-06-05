import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db';
import { signToken, requireAuth, JwtPayload } from '../auth';

const router = Router();

router.post('/login', (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password required' });
    return;
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const payload: JwtPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    function: user.function,
    name: user.name,
  };

  const token = signToken(payload);
  res.json({ token, user: payload });
});

router.post('/logout', requireAuth, (_req: Request, res: Response) => {
  res.json({ message: 'Logged out' });
});

router.get('/me', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as JwtPayload;
  res.json(user);
});

export default router;
