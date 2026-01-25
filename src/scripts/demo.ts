/**
 * Permify File Manager POC - Demo Script
 * 
 * This script demonstrates RBAC, ABAC, and ReBAC using the API
 * Run with: npx ts-node src/scripts/demo.ts
 */

const BASE_URL = 'http://localhost:3000';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

async function fetchApi<T>(
  method: string,
  endpoint: string,
  userId?: string,
  body?: object
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (userId) {
    headers['X-User-Id'] = userId;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  return response.json() as Promise<ApiResponse<T>>;
}

function log(message: string, data?: any) {
  console.log(`\n${message}`);
  if (data) {
    console.log(JSON.stringify(data, null, 2));
  }
}

function header(title: string) {
  console.log('\n' + '='.repeat(60));
  console.log(`  ${title}`);
  console.log('='.repeat(60));
}

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('🚀 Permify File Manager POC - Demo');
  console.log('===================================\n');

  // Check server health
  const health = await fetchApi<any>('GET', '/health');
  log('📡 Server Health:', health);

  // List users
  const users = await fetchApi<any[]>('GET', '/users');
  log('👥 Available Users:', users.data);

  // ==================================================
  // SCENARIO 1: Basic Ownership (RBAC)
  // ==================================================
  header('SCENARIO 1: Basic Ownership (RBAC)');

  // Alice creates a folder
  log('📁 Alice (user1) creates a folder...');
  const folderA = await fetchApi<any>('POST', '/folders', 'user1', {
    name: 'Alice Private Documents',
  });
  log('Created folder:', folderA.data);
  const folderAId = folderA.data?.id;

  await sleep(5000);

  // Alice can view her folder
  log('\n✅ Alice views her folder:');
  const aliceView = await fetchApi<any>('GET', `/folders/${folderAId}`, 'user1');
  log('Result:', aliceView);

  await sleep(5000);

  // Bob tries to view Alice's folder
  log('\n❌ Bob (user2) tries to view Alice\'s folder:');
  const bobView = await fetchApi<any>('GET', `/folders/${folderAId}`, 'user2');
  log('Result:', bobView);

  // ==================================================
  // SCENARIO 2: Sharing with Roles (RBAC)
  // ==================================================
  header('SCENARIO 2: Sharing with Roles (RBAC)');

  // Alice shares with Bob as viewer
  log('📤 Alice shares folder with Bob as "viewer"...');
  const share = await fetchApi<any>('POST', `/folders/${folderAId}/share`, 'user1', {
    target_user_id: 'user2',
    role: 'viewer',
  });
  log('Share result:', share);

  await sleep(5000);

  // Now Bob can view
  log('\n✅ Bob can now view:');
  const bobViewAfter = await fetchApi<any>('GET', `/folders/${folderAId}`, 'user2');
  log('Result:', bobViewAfter);

  // But Bob cannot edit
  log('\n❌ Bob tries to edit:');
  const bobEdit = await fetchApi<any>('PUT', `/folders/${folderAId}`, 'user2', {
    name: 'Bob Renamed This',
  });
  log('Result:', bobEdit);

  // Alice upgrades Bob to editor
  log('\n📤 Alice upgrades Bob to "editor"...');
  await fetchApi<any>('POST', `/folders/${folderAId}/share`, 'user1', {
    target_user_id: 'user2',
    role: 'editor',
  });

  await sleep(5000);

  // Now Bob can edit
  log('\n✅ Bob can now edit:');
  const bobEditAfter = await fetchApi<any>('PUT', `/folders/${folderAId}`, 'user2', {
    name: 'Documents (Renamed by Bob)',
  });
  log('Result:', bobEditAfter);

  // ==================================================
  // SCENARIO 3: Nested Folder Inheritance (ReBAC)
  // ==================================================
  header('SCENARIO 3: Nested Folder Inheritance (ReBAC) 🌟');
  console.log('This is the KEY demonstration of ReBAC!');
  console.log('FolderA > FolderB > FolderC > FileC1');
  console.log('Sharing FolderA should grant access to FileC1\n');

  // Create nested structure
  log('📁 Creating FolderA...');
  const folderARes = await fetchApi<any>('POST', '/folders', 'user1', {
    name: 'Root Folder A',
  });
  const rootFolderId = folderARes.data?.id;

  await sleep(300);

  log('📁 Creating FolderB inside FolderA...');
  const folderBRes = await fetchApi<any>('POST', '/folders', 'user1', {
    name: 'Nested Folder B',
    parent_id: rootFolderId,
  });
  const folderBId = folderBRes.data?.id;

  await sleep(300);

  log('📁 Creating FolderC inside FolderB...');
  const folderCRes = await fetchApi<any>('POST', '/folders', 'user1', {
    name: 'Deep Folder C',
    parent_id: folderBId,
  });
  const folderCId = folderCRes.data?.id;

  await sleep(300);

  log('📄 Creating FileC1 inside FolderC...');
  const fileRes = await fetchApi<any>('POST', '/files', 'user1', {
    name: 'secret-document.pdf',
    folder_id: folderCId,
  });
  const fileId = fileRes.data?.id;

  await sleep(5000);

  // Charlie has no access
  log('\n❌ Charlie (user3) tries to access FileC1 (no access):');
  const charlieNoAccess = await fetchApi<any>('GET', `/files/${fileId}`, 'user3');
  log('Result:', charlieNoAccess);

  // Alice shares ONLY the root folder with Charlie
  log('\n📤 Alice shares ONLY Root FolderA with Charlie as "viewer"...');
  await fetchApi<any>('POST', `/folders/${rootFolderId}/share`, 'user1', {
    target_user_id: 'user3',
    role: 'viewer',
  });

  await sleep(5000);

  // Now Charlie can access the deeply nested file!
  log('\n✅ Charlie can now access the deeply nested FileC1!');
  log('   (Permission inherited: FolderA → FolderB → FolderC → FileC1)');
  const charlieAccess = await fetchApi<any>('GET', `/files/${fileId}`, 'user3');
  log('Result:', charlieAccess);

  // Check permissions explicitly
  log('\n🔐 Permission checks for Charlie on FileC1:');
  const viewCheck = await fetchApi<any>('GET', `/files/${fileId}/check-permission?permission=view`, 'user3');
  const editCheck = await fetchApi<any>('GET', `/files/${fileId}/check-permission?permission=edit`, 'user3');
  const deleteCheck = await fetchApi<any>('GET', `/files/${fileId}/check-permission?permission=delete`, 'user3');
  
  console.log(`   View: ${viewCheck.data?.allowed ? '✅ ALLOWED' : '❌ DENIED'}`);
  console.log(`   Edit: ${editCheck.data?.allowed ? '✅ ALLOWED' : '❌ DENIED'}`);
  console.log(`   Delete: ${deleteCheck.data?.allowed ? '✅ ALLOWED' : '❌ DENIED'}`);

  // ==================================================
  // SCENARIO 4: Public Resources (ABAC)
  // ==================================================
  header('SCENARIO 4: Public Resources (ABAC)');

  log('📁 Alice creates a PUBLIC folder...');
  const publicFolder = await fetchApi<any>('POST', '/folders', 'user1', {
    name: 'Public Resources',
    is_public: true,
  });
  const publicFolderId = publicFolder.data?.id;

  await sleep(5000);

  // Charlie can view public folder (no share needed)
  log('\n✅ Charlie can view public folder (is_public = true):');
  const publicView = await fetchApi<any>('GET', `/folders/${publicFolderId}`, 'user3');
  log('Result:', publicView);

  // But Charlie cannot delete
  log('\n❌ Charlie tries to delete public folder:');
  const publicDelete = await fetchApi<any>('DELETE', `/folders/${publicFolderId}`, 'user3');
  log('Result:', publicDelete);

  // ==================================================
  // Summary
  // ==================================================
  header('DEMO COMPLETE');
  console.log(`
📊 Summary of Permission Types Demonstrated:

1. RBAC (Role-Based Access Control)
   - Roles: owner, editor, viewer
   - Owner has full control
   - Editor can view, edit, share
   - Viewer can only view

2. ABAC (Attribute-Based Access Control)
   - is_public attribute
   - Public resources viewable by anyone
   - Still requires ownership for delete

3. ReBAC (Relationship-Based Access Control)
   - Parent-child folder relationships
   - Permission inheritance through folder hierarchy
   - Share a parent → all children accessible

🔗 API Documentation: http://localhost:3000
`);
}

main().catch(console.error);
