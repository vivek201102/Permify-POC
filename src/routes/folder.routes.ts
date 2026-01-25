import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../config/database';
import { Folder, ApiResponse, Role } from '../types';
import {
  setupFolderPermissions,
  shareResource,
  unshareResource,
  checkPermission,
} from '../services/permify.service';
import {
  authMiddleware,
  requireFolderView,
  requireFolderEdit,
  requireFolderDelete,
  requireFolderShare,
} from '../middleware/permission.middleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// GET /folders - List user's folders (owned or shared)
router.get('/', async (req: Request, res: Response<ApiResponse<Folder[]>>) => {
  try {
    // For POC, return all folders owned by user
    // In production, you'd also check shared folders via Permify
    const folders = await query<Folder>(
      'SELECT * FROM folders WHERE owner_id = $1 ORDER BY created_at DESC',
      [req.userId]
    );
    res.json({ success: true, data: folders });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /folders/:id - Get folder by ID (requires view permission)
router.get('/:id', requireFolderView, async (req: Request, res: Response<ApiResponse<Folder>>) => {
  try {
    const folder = await queryOne<Folder>('SELECT * FROM folders WHERE id = $1', [req.params.id]);
    
    if (!folder) {
      res.status(404).json({ success: false, error: 'Folder not found' });
      return;
    }
    
    res.json({ success: true, data: folder });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /folders - Create new folder
router.post('/', async (req: Request, res: Response<ApiResponse<Folder>>) => {
  try {
    const { name, parent_id = null, is_public = false } = req.body;
    
    if (!name) {
      res.status(400).json({ success: false, error: 'Folder name is required' });
      return;
    }
    
    // If parent_id provided, check if user has edit permission on parent
    if (parent_id) {
      const hasPermission = await checkPermission(req.userId!, 'folder', parent_id, 'edit');
      if (!hasPermission) {
        res.status(403).json({ 
          success: false, 
          error: 'You do not have permission to create folders in this parent folder' 
        });
        return;
      }
    }
    
    const id = uuidv4();
    const folder = await queryOne<Folder>(
      'INSERT INTO folders (id, name, parent_id, owner_id, is_public) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [id, name, parent_id, req.userId, is_public]
    );
    
    // Setup permissions in Permify
    await setupFolderPermissions(id, req.userId!, parent_id, is_public);
    
    res.status(201).json({ success: true, data: folder! });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// PUT /folders/:id - Update folder (requires edit permission)
router.put('/:id', requireFolderEdit, async (req: Request, res: Response<ApiResponse<Folder>>) => {
  try {
    const { name, is_public } = req.body;
    
    const folder = await queryOne<Folder>(
      'UPDATE folders SET name = COALESCE($1, name), is_public = COALESCE($2, is_public) WHERE id = $3 RETURNING *',
      [name, is_public, req.params.id]
    );
    
    if (!folder) {
      res.status(404).json({ success: false, error: 'Folder not found' });
      return;
    }
    
    res.json({ success: true, data: folder });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE /folders/:id - Delete folder (requires delete permission - owner only)
router.delete('/:id', requireFolderDelete, async (req: Request, res: Response<ApiResponse>) => {
  try {
    const result = await queryOne<Folder>('DELETE FROM folders WHERE id = $1 RETURNING *', [req.params.id]);
    
    if (!result) {
      res.status(404).json({ success: false, error: 'Folder not found' });
      return;
    }
    
    res.json({ success: true, data: { message: 'Folder deleted successfully' } });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /folders/:id/share - Share folder with another user (requires share permission)
router.post('/:id/share', requireFolderShare, async (req: Request, res: Response<ApiResponse>) => {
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
    
    // Check if folder exists
    const folder = await queryOne<Folder>('SELECT * FROM folders WHERE id = $1', [req.params.id]);
    if (!folder) {
      res.status(404).json({ success: false, error: 'Folder not found' });
      return;
    }
    
    // Share via Permify
    await shareResource('folder', req.params.id, target_user_id, role);
    
    res.json({ 
      success: true, 
      data: { 
        message: `Folder shared with user ${target_user_id} as ${role}`,
        folderId: req.params.id,
        sharedWith: target_user_id,
        role: role
      } 
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE /folders/:id/share - Remove share (requires share permission)
router.delete('/:id/share', requireFolderShare, async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { target_user_id, role } = req.body as { target_user_id: string; role: Role };
    
    if (!target_user_id || !role) {
      res.status(400).json({ success: false, error: 'target_user_id and role are required' });
      return;
    }
    
    await unshareResource('folder', req.params.id, target_user_id, role);
    
    res.json({ 
      success: true, 
      data: { message: `Share removed for user ${target_user_id}` } 
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /folders/:id/check-permission - Check specific permission (for testing)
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
      'folder',
      req.params.id,
      permission as any
    );
    
    res.json({ 
      success: true, 
      data: { 
        userId: req.userId,
        resourceType: 'folder',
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
