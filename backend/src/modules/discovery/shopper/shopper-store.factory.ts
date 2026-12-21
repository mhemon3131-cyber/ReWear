// Member 2 - Features 8 and 9: choose the storage from the environment.
//
// Uses the same settings as the lookbooks, so all Member 2 data lives in one place:
//   M2_LOOKBOOK_STORAGE=postgres (default)  -> PostgreSQL via M2_DATABASE_URL or DATABASE_URL.
//   M2_LOOKBOOK_STORAGE=memory-demo         -> in-process memory. DEMO ONLY: lost on restart.
// There is no automatic fallback from PostgreSQL to memory.
import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { StorageMode } from '../lookbooks/lookbook.repository';
import { MemoryShopperStore } from './memory-shopper.store';
import { PostgresShopperStore } from './postgres-shopper.store';
import { ShopperStore } from './shopper.store';

export const SHOPPER_SETUP_MESSAGE =
  'Wishlist storage is not configured. Set M2_DATABASE_URL (or DATABASE_URL) to a PostgreSQL ' +
  'connection string and run "node scripts/member2-migrate.js" in the backend folder. ' +
  'For a non-persistent local demo only, set M2_LOOKBOOK_STORAGE=memory-demo.';

/** Chosen when no usable storage is configured: every request is refused with setup help. */
export class UnconfiguredShopperStore extends MemoryShopperStore {
  readonly mode: StorageMode = 'unconfigured';
  async ensureReady(): Promise<void> {
    throw new ServiceUnavailableException(SHOPPER_SETUP_MESSAGE);
  }
}

export function createShopperStore(env: NodeJS.ProcessEnv = process.env): ShopperStore {
  const choice = (env.M2_LOOKBOOK_STORAGE || 'postgres').trim().toLowerCase();
  const url = env.M2_DATABASE_URL || env.DATABASE_URL;
  const logger = new Logger('Member2Wishlist');
  if (choice === 'memory-demo') {
    logger.warn('Wishlist and feed are using IN-MEMORY DEMO storage. Data is lost when the backend restarts.');
    return new MemoryShopperStore();
  }
  if (choice !== 'postgres' || !url) {
    logger.warn(SHOPPER_SETUP_MESSAGE);
    return new UnconfiguredShopperStore();
  }
  return new PostgresShopperStore(url);
}
