import * as fs from 'fs';
import * as path from 'path';
import { initPermifyClient, writeSchema } from '../services/permify.service';

async function main() {
  console.log('🚀 Writing Permify Schema...\n');
  
  // Read schema file
  const schemaPath = path.join(__dirname, '../../permify-schema.perm');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  
  console.log('📄 Schema to write:');
  console.log('─'.repeat(50));
  console.log(schema);
  console.log('─'.repeat(50));
  
  // Initialize client
  initPermifyClient();
  
  // Write schema
  try {
    const version = await writeSchema(schema);
    console.log(`\n✅ Schema written successfully!`);
    console.log(`📌 Schema Version: ${version}`);
  } catch (error: any) {
    console.error(`\n❌ Failed to write schema: ${error.message}`);
    process.exit(1);
  }
  
  process.exit(0);
}

main();
