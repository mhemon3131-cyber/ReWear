// Apply all ReWear PostgreSQL schemas in order. Safe to run repeatedly.
// Usage:
//   npm run db:migrate
//   npm run db:migrate -- --seed
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

function readDotEnv() {
  const file = path.resolve(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return {};
  const result = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match) result[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return result;
}

async function main() {
  const env = { ...readDotEnv(), ...process.env };
  const url = env.DATABASE_URL || env.M2_DATABASE_URL;
  if (!url) throw new Error('Set DATABASE_URL in backend/.env before migrating.');
  const backend = path.resolve(__dirname, '..');
  const files = [
    'src/database/sql/000_core.sql',
    'src/modules/transactions/sql/m3_001_transactions.sql',
    'src/modules/discovery/sql/m2_001_lookbooks.sql',
    'src/modules/discovery/sql/m2_002_wishlist_feed.sql',
    'src/modules/discovery/sql/m2_003_lookbook_owner.sql',
    'src/modules/member4/001_member4.sql',
  ];
  if (process.argv.includes('--seed')) {
    files.push('src/modules/member4/002_member4_demo_seed.sql');
  }
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    for (const file of files) {
      await client.query(fs.readFileSync(path.join(backend, file), 'utf8'));
      console.log(`applied ${file}`);
    }
    console.log('ReWear PostgreSQL schema is ready.');
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((error) => {
  console.error(`Database migration failed: ${error.message}`);
  process.exitCode = 1;
});
