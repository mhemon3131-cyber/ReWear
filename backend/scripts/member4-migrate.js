// Member 4: create the Member 4 tables (safe to run repeatedly; never drops data).
// Usage (from the backend folder):
//   npm run member4:migrate            -> tables only
//   npm run member4:migrate -- --seed  -> tables + demo orders/event for testing
// Connection string comes from DATABASE_URL (environment or backend/.env).
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

function readDotEnv() {
  const file = path.resolve(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

async function main() {
  const env = { ...readDotEnv(), ...process.env };
  const url = env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is not set. Add it to backend/.env, e.g.\n  DATABASE_URL=postgresql://postgres:<password>@localhost:5432/rewear_db');
    process.exit(2);
  }
  const dir = path.resolve(__dirname, '..', 'src', 'modules', 'member4');
  const files = ['001_member4.sql'];
  if (process.argv.includes('--seed')) files.push('002_member4_demo_seed.sql');
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    for (const f of files) {
      await client.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      console.log(`  applied ${f}`);
    }
    const { rows } = await client.query(`SELECT
      (SELECT COUNT(*) FROM m4_challenges)::int AS challenges,
      (SELECT COUNT(*) FROM m4_verified_transactions WHERE status = 'COMPLETED')::int AS completed_orders,
      (SELECT COUNT(*) FROM m4_events)::int AS events`);
    console.log('Member 4 database ready:', rows[0]);
  } catch (err) {
    console.error(`Migration failed: ${err.code ? err.code + ' ' : ''}${err.message}`);
    if (err.code === '3D000') console.error('The database in DATABASE_URL does not exist yet. Create it first, e.g.:  createdb rewear_db');
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}

main();
