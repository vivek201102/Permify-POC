import { Request, Response, NextFunction } from 'express';
import { checkPermission } from '../services/permify.service';
import { Permission, ResourceType } from '../types';

// Extend Express Request to include user info
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

// Simple auth middleware (for POC - just reads user ID from header)
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const userId = req.headers['x-user-id'] as string;
  
  if (!userId) {
    res.status(401).json({
      success: false,
      error: 'Missing X-User-Id header. Please provide user ID for authentication.',
    });
    return;
  }
  
  req.userId = userId;
  next();
}

// Factory function to create permission check middleware
export function requirePermission(
  resourceType: ResourceType,
  permission: Permission,
  getResourceId: (req: Request) => string
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const userId = req.userId;
    const resourceId = getResourceId(req);
    
    if (!userId) {
      res.status(401).json({
        success: false,
        error: 'User not authenticated',
      });
      return;
    }
    
    if (!resourceId) {
      res.status(400).json({
        success: false,
        error: 'Resource ID not provided',
      });
      return;
    }
    
    try {
      const allowed = await checkPermission(userId, resourceType, resourceId, permission);
      
      if (!allowed) {
        res.status(403).json({
          success: false,
          error: `Permission denied: You don't have '${permission}' permission on this ${resourceType}`,
        });
        return;
      }
      
      next();
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: `Permission check failed: ${error.message}`,
      });
    }
  };
}

// Shorthand middleware creators
export const requireFolderView = requirePermission('folder', 'view', (req) => req.params.id);
export const requireFolderEdit = requirePermission('folder', 'edit', (req) => req.params.id);
export const requireFolderDelete = requirePermission('folder', 'delete', (req) => req.params.id);
export const requireFolderShare = requirePermission('folder', 'share', (req) => req.params.id);

export const requireFileView = requirePermission('file', 'view', (req) => req.params.id);
export const requireFileEdit = requirePermission('file', 'edit', (req) => req.params.id);
export const requireFileDelete = requirePermission('file', 'delete', (req) => req.params.id);
export const requireFileShare = requirePermission('file', 'share', (req) => req.params.id);
