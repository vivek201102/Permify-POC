import * as permify from '@permify/permify-node';
import { Permission, ResourceType, Role } from '../types';
import { Any } from '@permify/permify-node/dist/src/grpc/generated/google/protobuf/any';
import { BooleanValue } from '@permify/permify-node/dist/src/grpc/generated/base/v1/base';

// Permify client configuration
const PERMIFY_HOST = process.env.PERMIFY_HOST || 'localhost:3478';
const TENANT_ID = 'file-manager-tenant';

let client: ReturnType<typeof permify.grpc.newClient>;
let schemaVersion: string = '';
let tenantCreated: boolean = false;

// Initialize Permify client
export function initPermifyClient() {
  client = permify.grpc.newClient({
    endpoint: PERMIFY_HOST,
    cert: null,
    pk: null,
    certChain: null,
    insecure: true,
  });
  console.log('✅ Permify client initialized');
  return client;
}

// Get the client instance
export function getClient() {
  if (!client) {
    throw new Error('Permify client not initialized. Call initPermifyClient() first.');
  }
  return client;
}

// Create tenant if not exists
export async function ensureTenant(): Promise<void> {
  if (tenantCreated) return;

  const client = getClient();
  try {
    await client.tenancy.create({
      id: TENANT_ID,
      name: 'File Manager Tenant',
    });
    console.log('✅ Tenant created:', TENANT_ID);
    tenantCreated = true;
  } catch (error: any) {
    // Tenant might already exist, that's ok
    if (error.code === 6) { // ALREADY_EXISTS
      console.log('ℹ️  Tenant already exists:', TENANT_ID);
      tenantCreated = true;
    } else {
      console.warn('⚠️  Error creating tenant:', error.message);
      tenantCreated = true; // Continue anyway
    }
  }
}

// Write schema to Permify
export async function writeSchema(schema: string): Promise<string> {
  const client = getClient();

  // Ensure tenant exists first
  await ensureTenant();

  try {
    const response = await client.schema.write({
      tenantId: TENANT_ID,
      schema: schema,
    });

    schemaVersion = response.schemaVersion || '';
    console.log('✅ Schema written successfully. Version:', schemaVersion);
    return schemaVersion;
  } catch (error: any) {
    console.error('❌ Failed to write schema:', error.message);
    throw error;
  }
}

// Get current schema version - stores it from write operation
export async function getSchemaVersion(): Promise<string> {
  return schemaVersion;
}

// ===========================================
// RELATIONSHIP MANAGEMENT (ReBAC)
// ===========================================

// Write a relationship (e.g., user is owner of folder)
export async function writeRelationship(
  entityType: ResourceType | 'organization',
  entityId: string,
  relation: string,
  subjectType: string,
  subjectId: string
): Promise<boolean> {
  const client = getClient();

  try {
    await client.data.write({
      tenantId: TENANT_ID,
      metadata: {
        schemaVersion: await getSchemaVersion(),
      },
      tuples: [{
        entity: {
          type: entityType,
          id: entityId,
        },
        relation: relation,
        subject: {
          type: subjectType,
          id: subjectId,
        },
      }],
    });

    console.log(`✅ Relationship written: ${entityType}:${entityId}#${relation}@${subjectType}:${subjectId}`);
    return true;
  } catch (error: any) {
    console.error('❌ Failed to write relationship:', error.message);
    throw error;
  }
}

// Delete a relationship
export async function deleteRelationship(
  entityType: ResourceType,
  entityId: string,
  relation: string,
  subjectType: string,
  subjectId: string
): Promise<boolean> {
  const client = getClient();

  try {
    await client.data.delete({
      tenantId: TENANT_ID,
      tupleFilter: {
        entity: {
          type: entityType,
          ids: [entityId],
        },
        relation: relation,
        subject: {
          type: subjectType,
          ids: [subjectId],
        },
      },
    });

    console.log(`✅ Relationship deleted: ${entityType}:${entityId}#${relation}@${subjectType}:${subjectId}`);
    return true;
  } catch (error: any) {
    console.error('❌ Failed to delete relationship:', error.message);
    throw error;
  }
}

// ===========================================
// ATTRIBUTE MANAGEMENT (ABAC)
// ===========================================

// Write an attribute (e.g., is_public = true)
export async function writeAttribute(
  entityType: ResourceType,
  entityId: string,
  attributeName: string,
  attributeValue: boolean
): Promise<boolean> {
  const client = getClient();
  const booleanValue = BooleanValue.fromJSON({ data: attributeValue });
  const value = Any.fromJSON({
    typeUrl: 'type.googleapis.com/base.v1.BooleanValue',
    value: BooleanValue.encode(booleanValue).finish(),
  })
  try {
    await client.data.write({
      tenantId: TENANT_ID,
      metadata: {
        schemaVersion: await getSchemaVersion(),
      },
      attributes: [{
        entity: {
          type: entityType,
          id: entityId,
        },
        attribute: attributeName,
        value: value,
      }],
    });

    console.log(`✅ Attribute written: ${entityType}:${entityId}$${attributeName}=${attributeValue}`);
    return true;
  } catch (error: any) {
    console.error(error);
    console.error('❌ Failed to write attribute:', error.message);
    throw error;
  }
}

// ===========================================
// PERMISSION CHECKS
// ===========================================

// Check if user has permission on a resource
export async function checkPermission(
  userId: string,
  resourceType: ResourceType,
  resourceId: string,
  permission: Permission
): Promise<boolean> {
  const client = getClient();

  try {
    const response = await client.permission.check({
      tenantId: TENANT_ID,
      metadata: {
        schemaVersion: await getSchemaVersion(),
        depth: 20, // Allow deep traversal for nested folders
      },
      entity: {
        type: resourceType,
        id: resourceId,
      },
      permission: permission,
      subject: {
        type: 'user',
        id: userId,
      },
    });

    const allowed = response.can === permify.grpc.base.CheckResult.CHECK_RESULT_ALLOWED;
    console.log(`🔐 Permission check: user:${userId} ${permission} ${resourceType}:${resourceId} = ${allowed ? 'ALLOWED' : 'DENIED'}`);
    return allowed;
  } catch (error: any) {
    console.error('❌ Permission check failed:', error.message);
    return false;
  }
}

// ===========================================
// HELPER FUNCTIONS FOR COMMON OPERATIONS
// ===========================================

// Set owner of a resource
export async function setOwner(
  resourceType: ResourceType,
  resourceId: string,
  userId: string
): Promise<boolean> {
  return writeRelationship(resourceType, resourceId, 'owner', 'user', userId);
}

// Set parent folder (for inheritance)
export async function setParent(
  childType: ResourceType,
  childId: string,
  parentFolderId: string
): Promise<boolean> {
  return writeRelationship(childType, childId, 'parent', 'folder', parentFolderId);
}

// Share resource with a user
export async function shareResource(
  resourceType: ResourceType,
  resourceId: string,
  userId: string,
  role: Role
): Promise<boolean> {
  return writeRelationship(resourceType, resourceId, role, 'user', userId);
}

// Remove share
export async function unshareResource(
  resourceType: ResourceType,
  resourceId: string,
  userId: string,
  role: Role
): Promise<boolean> {
  return deleteRelationship(resourceType, resourceId, role, 'user', userId);
}

// Set public attribute
export async function setPublic(
  resourceType: ResourceType,
  resourceId: string,
  isPublic: boolean
): Promise<boolean> {

  return writeAttribute(resourceType, resourceId, 'is_public', isPublic);
}

// ===========================================
// BULK OPERATIONS
// ===========================================

// Setup permissions for a new folder
export async function setupFolderPermissions(
  folderId: string,
  ownerId: string,
  parentFolderId: string | null,
  isPublic: boolean
): Promise<void> {
  // Set owner
  await setOwner('folder', folderId, ownerId);

  // Set parent if exists (for inheritance)
  if (parentFolderId) {
    await setParent('folder', folderId, parentFolderId);
  }

  // Set public attribute
  await setPublic('folder', folderId, isPublic);
}

// Setup permissions for a new file
export async function setupFilePermissions(
  fileId: string,
  ownerId: string,
  folderId: string | null,
  isPublic: boolean
): Promise<void> {
  // Set owner
  await setOwner('file', fileId, ownerId);

  // Set parent folder if exists (for inheritance)
  if (folderId) {
    await setParent('file', fileId, folderId);
  }

  // Set public attribute
  await setPublic('file', fileId, isPublic);
}


export async function subjectFiltering(entityType: string, entityId: string, permission: Permission) {
  const client = getClient();
  const schemaVersion = await getSchemaVersion();
  const data = await client.permission.lookupSubject({
    tenantId: TENANT_ID,
    metadata: {
      schemaVersion: schemaVersion,
      depth: 20
    },
    entity: {
      type: entityType,
      id: entityId,
    },
    subjectReference: {
      type: "user"
    },
    permission: permission,
  });

  return data.subjectIds;
}

export async function lookupEntity(entityType: string, permission: string, userId: string) {
  const client = getClient();
  const schemaVersion = await getSchemaVersion()
  const data = await client.permission.lookupEntity({
    tenantId: TENANT_ID,
    metadata: {
      schemaVersion: schemaVersion,
      depth: 20
    },
    entityType: entityType,
    permission: permission,
    subject: {
      "type": "user",
      "id": userId
    },
    pageSize: 50
  })

  return data.entityIds;
}