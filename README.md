# Permify File Manager POC

This POC demonstrates **RBAC**, **ABAC**, and **ReBAC** authorization patterns using [Permify](https://permify.co/) for a Google Drive-like file management system.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Node.js + Express API                    │
│                      (localhost:3000)                        │
├─────────────────────────────────────────────────────────────┤
│  Routes: /files, /folders, /users                           │
├─────────────────────────────────────────────────────────────┤
│                    Permission Middleware                     │
│              (Checks Permify before each action)            │
├─────────────────────────────────────────────────────────────┤
│                      Permify Client                          │
│         (Write relationships, Check permissions)            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Permify (Docker)                          │
│                    (localhost:3478)                          │
│  Schema: user, file, folder with relationships              │
│  - owner, editor, viewer relations                          │
│  - parent-child folder inheritance (ReBAC)                  │
│  - is_public attribute (ABAC)                               │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌───────────────────────┐  ┌───────────────────────┐
│   Permify PostgreSQL  │  │   App PostgreSQL      │
│   (localhost:5433)    │  │   (localhost:5434)    │
└───────────────────────┘  └───────────────────────┘
```

## 🔐 Permission Model

### RBAC (Role-Based Access Control)
- **owner**: Full control (view, edit, delete, share)
- **editor**: Can view, edit, and share
- **viewer**: Can only view

### ABAC (Attribute-Based Access Control)
- **is_public**: If `true`, anyone can view the resource

### ReBAC (Relationship-Based Access Control)
- **parent-child inheritance**: If you have access to a parent folder, you automatically have access to all nested content

```
Folder A (shared with Bob as viewer)
  └── Folder B (Bob can view - inherited)
        └── Folder C (Bob can view - inherited)
              └── File C1.pdf (Bob can view - inherited!)
```

## 🚀 Quick Start

### 1. Start Docker Containers
```bash
docker-compose up -d
```

This starts:
- Permify authorization server
- PostgreSQL for Permify
- PostgreSQL for application data (with seed users)

### 2. Install Dependencies
```bash
npm install
```

### 3. Start the API Server
```bash
npm run dev
```

The server will:
- Connect to the database
- Initialize Permify client
- Create tenant and write schema
- Start on http://localhost:3000

## 📚 API Endpoints

### Users
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /users | List all users |
| GET | /users/:id | Get user by ID |
| POST | /users | Create user |

### Folders
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /folders | List your folders |
| GET | /folders/:id | Get folder (requires view) |
| POST | /folders | Create folder |
| PUT | /folders/:id | Update folder (requires edit) |
| DELETE | /folders/:id | Delete folder (requires owner) |
| POST | /folders/:id/share | Share with user |
| DELETE | /folders/:id/share | Remove share |
| GET | /folders/:id/check-permission | Check specific permission |

### Files
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /files | List your files |
| GET | /files/:id | Get file (requires view) |
| POST | /files | Create file |
| PUT | /files/:id | Update file (requires edit) |
| DELETE | /files/:id | Delete file (requires owner) |
| POST | /files/:id/share | Share with user |
| DELETE | /files/:id/share | Remove share |
| GET | /files/:id/check-permission | Check specific permission |

## 🧪 Testing Scenarios

### Prerequisites
The database is seeded with 3 users:
- `user1` - Alice (admin)
- `user2` - Bob (user)
- `user3` - Charlie (user)

### Test 1: Basic Ownership (RBAC)

```bash
# Alice creates a folder (becomes owner)
curl -X POST http://localhost:3000/folders \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user1" \
  -d '{"name": "Alice Documents"}'

# Save the folder ID from response
FOLDER_ID=<id-from-response>

# Alice can view her folder ✓
curl http://localhost:3000/folders/$FOLDER_ID \
  -H "X-User-Id: user1"

# Bob CANNOT view Alice's folder ✗ (403)
curl http://localhost:3000/folders/$FOLDER_ID \
  -H "X-User-Id: user2"
```

### Test 2: Sharing with Roles (RBAC)

```bash
# Alice shares folder with Bob as viewer
curl -X POST http://localhost:3000/folders/$FOLDER_ID/share \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user1" \
  -d '{"target_user_id": "user2", "role": "viewer"}'

# Now Bob CAN view ✓
curl http://localhost:3000/folders/$FOLDER_ID \
  -H "X-User-Id: user2"

# But Bob CANNOT edit ✗ (403)
curl -X PUT http://localhost:3000/folders/$FOLDER_ID \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user2" \
  -d '{"name": "Renamed by Bob"}'
```

### Test 3: Nested Folder Inheritance (ReBAC) 🌟

```bash
# Alice creates nested structure: FolderA > FolderB > FolderC > FileC1

# Create FolderA
FOLDER_A=$(curl -s -X POST http://localhost:3000/folders \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user1" \
  -d '{"name": "Folder A"}' | jq -r '.data.id')

# Create FolderB inside FolderA
FOLDER_B=$(curl -s -X POST http://localhost:3000/folders \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user1" \
  -d "{\"name\": \"Folder B\", \"parent_id\": \"$FOLDER_A\"}" | jq -r '.data.id')

# Create FolderC inside FolderB
FOLDER_C=$(curl -s -X POST http://localhost:3000/folders \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user1" \
  -d "{\"name\": \"Folder C\", \"parent_id\": \"$FOLDER_B\"}" | jq -r '.data.id')

# Create File inside FolderC
FILE_C1=$(curl -s -X POST http://localhost:3000/files \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user1" \
  -d "{\"name\": \"secret.pdf\", \"folder_id\": \"$FOLDER_C\"}" | jq -r '.data.id')

# Charlie has NO access to any of these ✗
curl http://localhost:3000/files/$FILE_C1 -H "X-User-Id: user3"

# Alice shares ONLY FolderA with Charlie as viewer
curl -X POST http://localhost:3000/folders/$FOLDER_A/share \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user1" \
  -d '{"target_user_id": "user3", "role": "viewer"}'

# Now Charlie CAN access the deeply nested file! ✓
# Permission inherits: FolderA -> FolderB -> FolderC -> FileC1
curl http://localhost:3000/files/$FILE_C1 -H "X-User-Id: user3"
```

### Test 4: Public Resources (ABAC)

```bash
# Alice creates a public folder
PUBLIC_FOLDER=$(curl -s -X POST http://localhost:3000/folders \
  -H "Content-Type: application/json" \
  -H "X-User-Id: user1" \
  -d '{"name": "Public Resources", "is_public": true}' | jq -r '.data.id')

# Anyone can view (even without share) ✓
curl http://localhost:3000/folders/$PUBLIC_FOLDER \
  -H "X-User-Id: user3"

# But only owner can delete ✗
curl -X DELETE http://localhost:3000/folders/$PUBLIC_FOLDER \
  -H "X-User-Id: user3"
```

### Test 5: Permission Check API

```bash
# Check Charlie's permissions on a folder
curl "http://localhost:3000/folders/$FOLDER_A/check-permission?permission=view" \
  -H "X-User-Id: user3"

curl "http://localhost:3000/folders/$FOLDER_A/check-permission?permission=edit" \
  -H "X-User-Id: user3"

curl "http://localhost:3000/folders/$FOLDER_A/check-permission?permission=delete" \
  -H "X-User-Id: user3"
```

## 📁 Project Structure

```
DAS/
├── docker-compose.yml          # Permify + PostgreSQL
├── init.sql                    # App DB schema + seed users
├── permify-schema.perm         # Authorization schema
├── package.json
├── tsconfig.json
├── test-scenarios.http         # REST Client tests
├── README.md
└── src/
    ├── index.ts                # Express server entry
    ├── config/
    │   └── database.ts         # PostgreSQL connection
    ├── services/
    │   └── permify.service.ts  # Permify client wrapper
    ├── middleware/
    │   └── permission.middleware.ts
    ├── routes/
    │   ├── user.routes.ts
    │   ├── folder.routes.ts
    │   └── file.routes.ts
    ├── scripts/
    │   └── write-schema.ts
    └── types/
        └── index.ts
```

## 🔧 Configuration

### Environment Variables
| Variable | Default | Description |
|----------|---------|-------------|
| PORT | 3000 | API server port |
| DB_HOST | localhost | App database host |
| DB_PORT | 5434 | App database port |
| DB_NAME | filemanager | App database name |
| DB_USER | appuser | App database user |
| DB_PASSWORD | apppass123 | App database password |
| PERMIFY_HOST | localhost:3478 | Permify gRPC endpoint |

## 🛑 Cleanup

```bash
# Stop and remove containers
docker-compose down

# Remove volumes (deletes all data)
docker-compose down -v
```

## 📖 Permify Schema Explained

```perm
entity folder {
    // Relations
    relation owner @user
    relation editor @user
    relation viewer @user
    relation parent @folder     // For ReBAC inheritance
    
    // Attributes
    attribute is_public boolean // For ABAC
    
    // Permissions with inheritance
    permission view = owner or editor or viewer or parent.view or is_public
    permission edit = owner or editor or parent.edit
    permission delete = owner
    permission share = owner or editor or parent.share
}
```

The `parent.view` syntax is the magic that enables ReBAC - it recursively checks if the user has view permission on the parent folder.

## 📚 Resources

- [Permify Documentation](https://docs.permify.co/)
- [Permify Node SDK](https://github.com/Permify/permify-node)
- [Google Zanzibar Paper](https://research.google/pubs/pub48190/) (Permify is inspired by this)
