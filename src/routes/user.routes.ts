import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../config/database';
import { User, ApiResponse } from '../types';

const router = Router();

// GET /users - List all users
router.get('/', async (req: Request, res: Response<ApiResponse<User[]>>) => {
  try {
    const users = await query<User>('SELECT * FROM users ORDER BY created_at DESC');
    res.json({ success: true, data: users });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /users/:id - Get user by ID
router.get('/:id', async (req: Request, res: Response<ApiResponse<User>>) => {
  try {
    const user = await queryOne<User>('SELECT * FROM users WHERE id = $1', [req.params.id]);
    
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }
    
    res.json({ success: true, data: user });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /users - Create new user
router.post('/', async (req: Request, res: Response<ApiResponse<User>>) => {
  try {
    const { email, name, role = 'user' } = req.body;
    
    if (!email || !name) {
      res.status(400).json({ success: false, error: 'Email and name are required' });
      return;
    }
    
    const id = uuidv4();
    const user = await queryOne<User>(
      'INSERT INTO users (id, email, name, role) VALUES ($1, $2, $3, $4) RETURNING *',
      [id, email, name, role]
    );
    
    res.status(201).json({ success: true, data: user! });
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(409).json({ success: false, error: 'User with this email already exists' });
      return;
    }
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
