// Type definitions for File Manager POC

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'user';
  created_at?: Date;
}

export interface Folder {
  id: string;
  name: string;
  parent_id: string | null;
  owner_id: string;
  is_public: boolean;
  created_at?: Date;
}

export interface File {
  id: string;
  name: string;
  folder_id: string | null;
  owner_id: string;
  is_public: boolean;
  size_bytes: number;
  created_at?: Date;
}

// Permission types
export type Permission = 'view' | 'edit' | 'delete' | 'share';
export type ResourceType = 'file' | 'folder';
export type Role = 'owner' | 'editor' | 'viewer';

// Share request payload
export interface ShareRequest {
  resourceType: ResourceType;
  resourceId: string;
  targetUserId: string;
  role: Role;
}

// Permission check request
export interface PermissionCheckRequest {
  userId: string;
  resourceType: ResourceType;
  resourceId: string;
  permission: Permission;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}
