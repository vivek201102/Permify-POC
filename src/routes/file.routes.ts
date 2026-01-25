import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../config/database';
import { File, Folder, ApiResponse, Role } from '../types';
import {
  setupFilePermissions,
  shareResource,
  unshareResource,
  checkPermission,
} from '../services/permify.service';
import {
  authMiddleware,
  requireFileView,
  requireFileEdit,
  requireFileDelete,
  requireFileShare,
} from '../middleware/permission.middleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// GET /files - List user's files
router.get('/', async (req: Request, res: Response<ApiResponse<File[]>>) => {
  try {
    const files = await query<File>(
      'SELECT * FROM files WHERE owner_id = $1 ORDER BY created_at DESC',
      [req.userId]
    );
    res.json({ success: true, data: files });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /files/:id - Get file by ID (requires view permission)
router.get('/:id', requireFileView, async (req: Request, res: Response<ApiResponse<File>>) => {
  try {
    const file = await queryOne<File>('SELECT * FROM files WHERE id = $1', [req.params.id]);
    
    if (!file) {
      res.status(404).json({ success: false, error: 'File not found' });
      return;
    }
    
    res.json({ success: true, data: file });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /files - Create new file
router.post('/', async (req: Request, res: Response<ApiResponse<File>>) => {
  try {
    const { name, folder_id = null, is_public = false, size_bytes = 0 } = req.body;
    
    if (!name) {
      res.status(400).json({ success: false, error: 'File name is required' });
      return;
    }
    
    // If folder_id provided, check if user has edit permission on folder
    if (folder_id) {
      const hasPermission = await checkPermission(req.userId!, 'folder', folder_id, 'edit');
      if (!hasPermission) {
        res.status(403).json({ 
          success: false, 
          error: 'You do not have permission to create files in this folder' 
        });
        return;
      }
      
      // Verify folder exists
      const folder = await queryOne<Folder>('SELECT * FROM folders WHERE id = $1', [folder_id]);
      if (!folder) {
        res.status(404).json({ success: false, error: 'Parent folder not found' });
        return;
      }
    }
    
    const id = uuidv4();
    const file = await queryOne<File>(
      'INSERT INTO files (id, name, folder_id, owner_id, is_public, size_bytes) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [id, name, folder_id, req.userId, is_public, size_bytes]
    );
    
    // Setup permissions in Permify
    await setupFilePermissions(id, req.userId!, folder_id, is_public);
    
    res.status(201).json({ success: true, data: file! });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// PUT /files/:id - Update file (requires edit permission)
router.put('/:id', requireFileEdit, async (req: Request, res: Response<ApiResponse<File>>) => {
  try {
    const { name, is_public, size_bytes } = req.body;
    
    const file = await queryOne<File>(
      `UPDATE files SET 
        name = COALESCE($1, name), 
        is_public = COALESCE($2, is_public),
        size_bytes = COALESCE($3, size_bytes)
      WHERE id = $4 RETURNING *`,
      [name, is_public, size_bytes, req.params.id]
    );
    
    if (!file) {
      res.status(404).json({ success: false, error: 'File not found' });
      return;
    }
    
    res.json({ success: true, data: file });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE /files/:id - Delete file (requires delete permission - owner only)
router.delete('/:id', requireFileDelete, async (req: Request, res: Response<ApiResponse>) => {
  try {
    const result = await queryOne<File>('DELETE FROM files WHERE id = $1 RETURNING *', [req.params.id]);
    
    if (!result) {
      res.status(404).json({ success: false, error: 'File not found' });
      return;
    }
    
    res.json({ success: true, data: { message: 'File deleted successfully' } });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /files/:id/share - Share file with another user
router.post('/:id/share', requireFileShare, async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { target_user_id, role } = req.body as { target_user_id: string; role: Role };
    
    if (!target_user_id || !role) {
      res.status(400).json({ success: false, error: 'target_user_id and role are required' });
      return;
    }
    
    if (!['owner', 'editor', 'viewer'].includes(role)) {
      res.status(400).json({ success: false, error: 'Invalid role. Must be: owner, editor, or viewer' });
      return;
    }
    
    // Check if file exists
    const file = await queryOne<File>('SELECT * FROM files WHERE id = $1', [req.params.id]);
    if (!file) {
      res.status(404).json({ success: false, error: 'File not found' });
      return;
    }
    
    // Share via Permify
    await shareResource('file', req.params.id, target_user_id, role);
    
    res.json({ 
      success: true, 
      data: { 
        message: `File shared with user ${target_user_id} as ${role}`,
        fileId: req.params.id,
        sharedWith: target_user_id,
        role: role
      } 
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE /files/:id/share - Remove share
router.delete('/:id/share', requireFileShare, async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { target_user_id, role } = req.body as { target_user_id: string; role: Role };
    
    if (!target_user_id || !role) {
      res.status(400).json({ success: false, error: 'target_user_id and role are required' });
      return;
    }
    
    await unshareResource('file', req.params.id, target_user_id, role);
    
    res.json({ 
      success: true, 
      data: { message: `Share removed for user ${target_user_id}` } 
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /files/:id/check-permission - Check specific permission (for testing)
router.get('/:id/check-permission', async (req: Request, res: Response<ApiResponse>) => {
  try {
    const permission = req.query.permission as string;
    
    if (!permission || !['view', 'edit', 'delete', 'share'].includes(permission)) {
      res.status(400).json({ 
        success: false, 
        error: 'Valid permission query param required: view, edit, delete, share' 
      });
      return;
    }
    
    const allowed = await checkPermission(
      req.userId!,
      'file',
      req.params.id,
      permission as any
    );
    
    res.json({ 
      success: true, 
      data: { 
        userId: req.userId,
        resourceType: 'file',
        resourceId: req.params.id,
        permission,
        allowed 
      } 
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
