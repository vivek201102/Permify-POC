import express from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { testConnection } from './config/database';
import { initPermifyClient, writeSchema, getSchemaVersion } from './services/permify.service';
import userRoutes from './routes/user.routes';
import folderRoutes from './routes/folder.routes';
import fileRoutes from './routes/file.routes';
import accessRoutes from './routes/access.route';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Request logging
app.use((req, res, next) => {
  console.log(`📨 ${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/users', userRoutes);
app.use('/folders', folderRoutes);
app.use('/files', fileRoutes);
app.use('/access', accessRoutes)

// Health check
app.get('/health', async (req, res) => {
  const schemaVersion = await getSchemaVersion();
  res.json({
    status: 'ok',
    service: 'Permify File Manager POC',
    permifySchemaVersion: schemaVersion || 'not loaded'
  });
});

// API Documentation endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'Permify File Manager POC',
    description: 'Demonstrating RBAC, ABAC, ReBAC with Permify',
    endpoints: {
      users: {
        'GET /users': 'List all users',
        'GET /users/:id': 'Get user by ID',
        'POST /users': 'Create new user (body: {email, name, role?})',
      },
      folders: {
        'GET /folders': 'List your folders (requires X-User-Id header)',
        'GET /folders/:id': 'Get folder (requires view permission)',
        'POST /folders': 'Create folder (body: {name, parent_id?, is_public?})',
        'PUT /folders/:id': 'Update folder (requires edit permission)',
        'DELETE /folders/:id': 'Delete folder (requires delete/owner permission)',
        'POST /folders/:id/share': 'Share folder (body: {target_user_id, role})',
        'DELETE /folders/:id/share': 'Unshare folder',
        'GET /folders/:id/check-permission?permission=view|edit|delete|share': 'Check permission',
      },
      files: {
        'GET /files': 'List your files (requires X-User-Id header)',
        'GET /files/:id': 'Get file (requires view permission)',
        'POST /files': 'Create file (body: {name, folder_id?, is_public?, size_bytes?})',
        'PUT /files/:id': 'Update file (requires edit permission)',
        'DELETE /files/:id': 'Delete file (requires delete/owner permission)',
        'POST /files/:id/share': 'Share file (body: {target_user_id, role})',
        'DELETE /files/:id/share': 'Unshare file',
        'GET /files/:id/check-permission?permission=view|edit|delete|share': 'Check permission',
      },
    },
    authentication: 'Pass X-User-Id header with user ID for all protected routes',
    permissionTypes: {
      RBAC: 'Roles: owner, editor, viewer on resources',
      ABAC: 'Attributes: is_public flag allows anyone to view',
      ReBAC: 'Relationships: Parent folder permissions inherit to children',
    },
  });
});

// Initialize and start server
async function start() {
  console.log('🚀 Starting Permify File Manager POC...\n');

  // Test database connection
  const dbConnected = await testConnection();
  if (!dbConnected) {
    console.error('❌ Cannot start without database connection');
    process.exit(1);
  }

  // Initialize Permify client
  initPermifyClient();

  // Try to write schema (if Permify is ready)
  try {
    const schemaPath = path.join(__dirname, '../permify-schema.perm');
    const schema = fs.readFileSync(schemaPath, 'utf-8');
    await writeSchema(schema);
  } catch (error: any) {
    console.warn('⚠️  Could not write schema to Permify:', error.message);
    console.warn('   Make sure Permify is running and try: npm run schema:write\n');
  }

  // Start server
  app.listen(PORT, () => {
    console.log(`\n✅ Server running on http://localhost:${PORT}`);
    console.log(`📚 API Documentation: http://localhost:${PORT}/`);
    console.log(`❤️  Health Check: http://localhost:${PORT}/health\n`);
  });
}

start();
