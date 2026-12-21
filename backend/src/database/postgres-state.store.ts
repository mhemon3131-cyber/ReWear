import { Injectable, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { Pool } from 'pg';

/** PostgreSQL-backed records for the prototype's core services. */
@Injectable()
export class PostgresStateStore implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool | null;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    this.pool = connectionString
      ? new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5000 })
      : null;
  }

  async onModuleInit() {
    if (!this.pool) throw new Error('DATABASE_URL is required. Set it in backend/.env before starting the backend.');
    try {
      await this.pool.query('SELECT 1 FROM rewear_state LIMIT 1');
    } catch (error) {
      throw new Error(`PostgreSQL is unavailable or not migrated. Run npm run db:migrate. ${error.message}`);
    }
  }

  async onModuleDestroy() { await this.pool?.end(); }

  private db(): Pool {
    if (!this.pool) {
      throw new ServiceUnavailableException('DATABASE_URL is required. Configure PostgreSQL and run npm run db:migrate.');
    }
    return this.pool;
  }

  async load<T>(namespace: string, fallback: T[]): Promise<T[]> {
    const result = await this.db().query<{ payload: T }>(
      'SELECT payload FROM rewear_state WHERE namespace = $1 ORDER BY position, id',
      [namespace],
    );
    if (result.rows.length) return result.rows.map((row) => this.restoreDates(row.payload) as T);
    if (fallback.length) await this.save(namespace, fallback);
    return fallback;
  }

  async findUserByEmail(email: string) {
    const result = await this.db().query(
      `SELECT id, name, email, university, is_student_verified AS "isStudentVerified",
              swap_credit_balance AS "swapCreditBalance", reputation_score AS "reputationScore",
              password_hash AS "passwordHash", role, created_at AS "createdAt"
       FROM users WHERE email = $1`,
      [email.trim().toLowerCase()],
    );
    return result.rows[0] ?? null;
  }

  async listUsers() {
    const result = await this.db().query(
      `SELECT id, name, email, university, is_student_verified AS "isStudentVerified",
              swap_credit_balance AS "swapCreditBalance", reputation_score AS "reputationScore",
              role, created_at AS "createdAt" FROM users ORDER BY created_at, id`,
    );
    return result.rows;
  }

  async createUser(user: {
    id: string; name: string; email: string; university?: string; isStudentVerified: boolean;
    swapCreditBalance: number; reputationScore: number; passwordHash: string; role: string;
  }) {
    const client = await this.db().connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `INSERT INTO users(id, name, email, university, is_student_verified, swap_credit_balance, reputation_score, password_hash, role)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING id, name, email, university, is_student_verified AS "isStudentVerified",
                   swap_credit_balance AS "swapCreditBalance", reputation_score AS "reputationScore",
                   role, created_at AS "createdAt"`,
        [user.id, user.name, user.email.trim().toLowerCase(), user.university ?? null, user.isStudentVerified,
          user.swapCreditBalance, user.reputationScore, user.passwordHash, user.role],
      );
      const created = result.rows[0];
      await client.query(
        `INSERT INTO rewear_state(namespace, id, position, payload)
         VALUES ('users', $1, 0, $2::jsonb)`,
        [created.id, JSON.stringify(created)],
      );
      await client.query('COMMIT');
      return created;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private restoreDates(value: unknown, key = ''): unknown {
    const dateKeys = new Set([
      'createdAt', 'updatedAt', 'pickupRequestedAt', 'estimatedDelivery',
      'actualDeliveryAt', 'returnedAt', 'escrowLockedAt', 'submittedAt',
      'sentAt', 'paidAt', 'resolvedAt', 'timestamp', 'startDate', 'endDate', 'cancellationAllowedUntil',
    ]);
    if (Array.isArray(value)) return value.map((entry) => this.restoreDates(entry));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, this.restoreDates(child, childKey)]));
    }
    if (dateKeys.has(key) && typeof value === 'string') {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return value;
  }

  async save<T extends { id?: string }>(namespace: string, records: T[]): Promise<void> {
    const client = await this.db().connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM rewear_state WHERE namespace = $1', [namespace]);
      for (const [position, record] of records.entries()) {
        const id = String(record.id ?? position);
        await client.query(
          'INSERT INTO rewear_state(namespace, id, position, payload) VALUES ($1, $2, $3, $4::jsonb)',
          [namespace, id, position, JSON.stringify(record)],
        );
      }
      // Keep the first core domains available in conventional relational tables too.
      if (namespace === 'users') {
        await client.query('DELETE FROM users');
        for (const value of records as Array<Record<string, unknown>>) {
          await client.query(
            `INSERT INTO users(id, name, email, university, is_student_verified, swap_credit_balance, reputation_score, password_hash)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
            [value.id, value.name, value.email, value.university ?? null, value.isStudentVerified ?? false,
              value.swapCreditBalance ?? 0, value.reputationScore ?? 0, value.passwordHash ?? null],
          );
        }
      } else if (namespace === 'listings') {
        await client.query('DELETE FROM listings');
        for (const value of records as Array<Record<string, unknown>>) {
          await client.query(
            `INSERT INTO listings(id, seller_id, title, status, sale_price, listing_data)
             VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
            [value.id, value.sellerId, value.title, value.status, value.salePrice ?? 0, JSON.stringify(value)],
          );
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
