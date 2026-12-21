// Member 2 - Features 8 and 9: PostgreSQL storage (tables in sql/m2_002_wishlist_feed.sql).
import { HttpException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Pool, PoolClient } from 'pg';
import { FeedPreferences, InteractionRecord, InteractionType } from '../entities/feed.entity';
import { AlertSettings, WishlistAlertRecord, WishlistCheck, WishlistItemRecord } from '../entities/wishlist.entity';
import { MAX_ALERTS, ShopperStore } from './shopper.store';

const toItem = (row: any): WishlistItemRecord => ({
  ownerId: row.owner_id,
  listingId: row.listing_id,
  snapshot: row.snapshot,
  lastSeen: row.last_seen,
  settings: {
    notifyPriceDrop: row.notify_price_drop,
    notifyAvailability: row.notify_availability,
    // NUMERIC columns arrive as strings.
    target: row.target_mode ? { mode: row.target_mode, amount: Number(row.target_amount) } : null,
  },
  createdAt: row.created_at,
});

const toAlert = (row: any): WishlistAlertRecord => ({
  id: row.id,
  ownerId: row.owner_id,
  listingId: row.listing_id,
  type: row.type,
  details: row.details,
  createdAt: row.created_at,
  readAt: row.read_at,
});

export class PostgresShopperStore implements ShopperStore {
  readonly mode = 'postgres' as const;
  readonly persistent = true;
  private readonly logger = new Logger('Member2Wishlist');
  private readonly pool: Pool;
  private schemaVerified = false;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000 });
    // Without this listener an idle-client error (e.g. database restart) would crash Node.
    this.pool.on('error', (err) => this.logger.warn(`PostgreSQL idle client error: ${err.message}`));
  }

  /** Database failures become a 503 response. The reason is logged, not sent to the browser. */
  private async guard<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (err: any) {
      if (err instanceof HttpException) throw err;
      this.logger.error(`PostgreSQL error ${err?.code ?? ''}: ${err?.message}`);
      throw new ServiceUnavailableException('The wishlist database is unavailable right now. Nothing was changed.');
    }
  }

  private query(sql: string, params: unknown[] = []) {
    return this.guard(() => this.pool.query(sql, params));
  }

  private transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    return this.guard(async () => {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const result = await work(client);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    });
  }

  async ensureReady() {
    if (this.schemaVerified) return;
    const { rows } = await this.query(
      "SELECT to_regclass('m2_wishlist_alerts') IS NOT NULL AND to_regclass('m2_feed_hidden') IS NOT NULL AS ready",
    );
    if (!rows[0]?.ready) {
      throw new ServiceUnavailableException(
        'PostgreSQL is reachable but the wishlist tables are missing. Run "node scripts/member2-migrate.js" in the backend folder.',
      );
    }
    this.schemaVerified = true;
  }

  async close() {
    await this.pool.end().catch(() => undefined);
  }

  // Feature 9: wishlist -------------------------------------------------------

  async listWishlist(ownerId: string) {
    const { rows } = await this.query(
      'SELECT * FROM m2_wishlist_items WHERE owner_id = $1 ORDER BY created_at DESC, listing_id',
      [ownerId],
    );
    return rows.map(toItem);
  }

  async getWishlistItem(ownerId: string, listingId: string) {
    const { rows } = await this.query('SELECT * FROM m2_wishlist_items WHERE owner_id = $1 AND listing_id = $2', [ownerId, listingId]);
    return rows[0] ? toItem(rows[0]) : null;
  }

  async addWishlistItem(item: WishlistItemRecord) {
    const { notifyPriceDrop, notifyAvailability, target } = item.settings;
    await this.query(
      `INSERT INTO m2_wishlist_items
         (owner_id, listing_id, snapshot, last_seen, notify_price_drop, notify_availability, target_mode, target_amount, created_at)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6, $7, $8, $9)
       ON CONFLICT (owner_id, listing_id) DO NOTHING`,
      [
        item.ownerId, item.listingId, JSON.stringify(item.snapshot), JSON.stringify(item.lastSeen),
        notifyPriceDrop, notifyAvailability, target?.mode ?? null, target?.amount ?? null, item.createdAt,
      ],
    );
  }

  async updateAlertSettings(ownerId: string, listingId: string, settings: AlertSettings) {
    const { rowCount } = await this.query(
      `UPDATE m2_wishlist_items
          SET notify_price_drop = $3, notify_availability = $4, target_mode = $5, target_amount = $6
        WHERE owner_id = $1 AND listing_id = $2`,
      [ownerId, listingId, settings.notifyPriceDrop, settings.notifyAvailability, settings.target?.mode ?? null, settings.target?.amount ?? null],
    );
    return rowCount > 0;
  }

  async removeWishlistItem(ownerId: string, listingId: string) {
    const { rowCount } = await this.query('DELETE FROM m2_wishlist_items WHERE owner_id = $1 AND listing_id = $2', [ownerId, listingId]);
    return rowCount > 0;
  }

  async checkWishlist(ownerId: string, decide: (items: WishlistItemRecord[]) => Promise<WishlistCheck[]>) {
    await this.transaction(async (client) => {
      // FOR UPDATE makes a second check of the same wishlist wait until this one has saved.
      const { rows } = await client.query(
        'SELECT * FROM m2_wishlist_items WHERE owner_id = $1 ORDER BY listing_id FOR UPDATE',
        [ownerId],
      );
      const checks = await decide(rows.map(toItem));
      for (const check of checks) {
        await client.query('UPDATE m2_wishlist_items SET last_seen = $3::jsonb WHERE owner_id = $1 AND listing_id = $2', [
          ownerId, check.listingId, JSON.stringify(check.lastSeen),
        ]);
        for (const alert of check.alerts) {
          await client.query(
            'INSERT INTO m2_wishlist_alerts (id, owner_id, listing_id, type, details, created_at) VALUES ($1, $2, $3, $4, $5::jsonb, clock_timestamp())',
            [randomUUID(), ownerId, check.listingId, alert.type, JSON.stringify(alert.details)],
          );
        }
      }
      if (checks.some((c) => c.alerts.length)) {
        await client.query(
          `DELETE FROM m2_wishlist_alerts WHERE id IN
             (SELECT id FROM m2_wishlist_alerts WHERE owner_id = $1 ORDER BY created_at DESC, id OFFSET $2)`,
          [ownerId, MAX_ALERTS],
        );
      }
    });
  }

  async listAlerts(ownerId: string) {
    const { rows } = await this.query('SELECT * FROM m2_wishlist_alerts WHERE owner_id = $1 ORDER BY created_at DESC, id', [ownerId]);
    return rows.map(toAlert);
  }

  async markAlertsRead(ownerId: string, ids?: string[]) {
    await this.query(
      `UPDATE m2_wishlist_alerts SET read_at = now()
        WHERE owner_id = $1 AND read_at IS NULL AND ($2::uuid[] IS NULL OR id = ANY($2::uuid[]))`,
      [ownerId, ids ?? null],
    );
  }

  // Feature 8: feed -----------------------------------------------------------

  async getPreferences(ownerId: string): Promise<FeedPreferences | null> {
    const { rows } = await this.query('SELECT * FROM m2_feed_preferences WHERE owner_id = $1', [ownerId]);
    const row = rows[0];
    if (!row) return null;
    return { categories: row.categories, sizes: row.sizes, modes: row.modes, maxPrice: row.max_price === null ? null : Number(row.max_price) };
  }

  async savePreferences(ownerId: string, p: FeedPreferences) {
    await this.query(
      `INSERT INTO m2_feed_preferences (owner_id, categories, sizes, modes, max_price)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (owner_id) DO UPDATE
         SET categories = EXCLUDED.categories, sizes = EXCLUDED.sizes, modes = EXCLUDED.modes,
             max_price = EXCLUDED.max_price, updated_at = now()`,
      [ownerId, p.categories, p.sizes, p.modes, p.maxPrice],
    );
  }

  async recordInteraction(ownerId: string, listingId: string, type: InteractionType) {
    await this.query(
      `INSERT INTO m2_feed_interactions (owner_id, listing_id, type) VALUES ($1, $2, $3)
       ON CONFLICT (owner_id, listing_id, type) DO UPDATE
         SET count = LEAST(m2_feed_interactions.count + 1, 1000000), last_at = now()`,
      [ownerId, listingId, type],
    );
  }

  async listInteractions(ownerId: string): Promise<InteractionRecord[]> {
    const { rows } = await this.query('SELECT listing_id, type, count, last_at FROM m2_feed_interactions WHERE owner_id = $1', [ownerId]);
    return rows.map((r) => ({ listingId: r.listing_id, type: r.type, count: r.count, lastAt: r.last_at }));
  }

  async listHidden(ownerId: string) {
    const { rows } = await this.query('SELECT listing_id FROM m2_feed_hidden WHERE owner_id = $1', [ownerId]);
    return rows.map((r) => r.listing_id);
  }

  async hideListing(ownerId: string, listingId: string) {
    await this.query('INSERT INTO m2_feed_hidden (owner_id, listing_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ownerId, listingId]);
  }

  async unhideListing(ownerId: string, listingId?: string) {
    await this.query('DELETE FROM m2_feed_hidden WHERE owner_id = $1 AND ($2::text IS NULL OR listing_id = $2)', [ownerId, listingId ?? null]);
  }
}
