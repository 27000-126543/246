import { Router, type Request, type Response } from 'express';
import { db } from '../db';
import type { User } from '@shared/types';

const router = Router();

router.post('/login', (req: Request, res: Response) => {
  const { userId, email }: { userId?: string; email?: string } = req.body;

  if (!userId && !email) {
    return res.status(400).json({ error: '请提供用户ID或邮箱' });
  }

  let user: any;
  if (userId) {
    user = db.prepare('SELECT id, name, role, email FROM users WHERE id = ?').get(userId);
  } else if (email) {
    user = db.prepare('SELECT id, name, role, email FROM users WHERE email = ?').get(email);
  }

  if (!user) {
    return res.status(404).json({ error: '用户不存在' });
  }

  res.json({
    user: user as User,
    token: 'mock_token_' + Math.random().toString(36).substr(2, 16),
  });
});

router.get('/users', (req: Request, res: Response) => {
  const users = db.prepare('SELECT id, name, role, email FROM users').all();
  res.json(users);
});

router.get('/users/:id', (req: Request, res: Response) => {
  const user = db.prepare('SELECT id, name, role, email FROM users WHERE id = ?').get(req.params.id);
  if (!user) {
    return res.status(404).json({ error: '用户不存在' });
  }
  res.json(user);
});

export default router;
