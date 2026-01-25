-- Initialize Application Database Schema

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(50) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'user', -- RBAC: admin, user
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Folders table
CREATE TABLE IF NOT EXISTS folders (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    parent_id VARCHAR(50) REFERENCES folders(id) ON DELETE CASCADE,
    owner_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
    is_public BOOLEAN DEFAULT FALSE, -- ABAC: public attribute
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Files table
CREATE TABLE IF NOT EXISTS files (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    folder_id VARCHAR(50) REFERENCES folders(id) ON DELETE CASCADE,
    owner_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
    is_public BOOLEAN DEFAULT FALSE, -- ABAC: public attribute
    size_bytes BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed some test users
INSERT INTO users (id, email, name, role) VALUES
    ('user1', 'alice@example.com', 'Alice', 'admin'),
    ('user2', 'bob@example.com', 'Bob', 'user'),
    ('user3', 'charlie@example.com', 'Charlie', 'user')
ON CONFLICT (id) DO NOTHING;
