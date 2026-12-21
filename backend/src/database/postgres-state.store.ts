import { Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';

/** PostgreSQL-backed persistence for ReWear's core and transactional services. */
@Injectable()
export class PostgresStateStore implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PostgresStateStore.name);
  private readonly pool: Pool | null;
  private readonly memoryState = new Map<string, unknown[]>();
  private readonly memoryUsers = new Map<string, {
    id: string; name: string; email: string; university?: string; isStudentVerified: boolean;
    swapCreditBalance: number; reputationScore: number; passwordHash: string; role: string; createdAt: Date;
  }>();

  constructor() {
    const connectionString = process.env.DATABASE_URL?.trim();
    this.pool = connectionString
      ? new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5000 })
      : null;
    this.pool?.on('error', (err) => this.logger.warn(`PostgreSQL idle client error: ${err.message}`));
  }

  async onModuleInit() {
    if (!this.pool) {
      this.logger.warn('DATABASE_URL not set; core services running in-memory. Set DATABASE_URL in backend/.env and run npm run db:migrate for PostgreSQL.');
      return;
    }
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
    if (!this.pool) {
      const existing = this.memoryState.get(namespace) as T[] | undefined;
      if (existing) return existing;
      this.memoryState.set(namespace, fallback);
      return fallback;
    }
    const result = await this.db().query<{ payload: T }>(
      'SELECT payload FROM rewear_state WHERE namespace = $1 ORDER BY position, id',
      [namespace],
    );
    if (result.rows.length) return result.rows.map((row) => this.restoreDates(row.payload) as T);
    if (fallback.length) await this.save(namespace, fallback);
    return fallback;
  }

  async findUserByEmail(email: string) {
    const normalized = email.trim().toLowerCase();
    if (!this.pool) {
      return this.memoryUsers.get(normalized) ?? null;
    }
    const result = await this.db().query(
      `SELECT id, name, email, university, is_student_verified AS "isStudentVerified",
              swap_credit_balance AS "swapCreditBalance", reputation_score AS "reputationScore",
              password_hash AS "passwordHash", role, created_at AS "createdAt"
       FROM users WHERE email = $1`,
      [normalized],
    );
    return result.rows[0] ?? null;
  }

  async listUsers() {
    if (!this.pool) {
      return Array.from(this.memoryUsers.values()).map(({ passwordHash: _pw, ...safe }) => safe);
    }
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
    const normalized = user.email.trim().toLowerCase();
    if (!this.pool) {
      if (this.memoryUsers.has(normalized)) {
        const err = new Error('Duplicate email') as Error & { code?: string };
        err.code = '23505';
        throw err;
      }
      const created = { ...user, email: normalized, createdAt: new Date() };
      this.memoryUsers.set(normalized, created);
      const { passwordHash: _pw, ...safe } = created;
      return safe;
    }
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
         VALUES ('users', $1, 0, $2::jsonb)
         ON CONFLICT (namespace, id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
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

  private async deleteRemovedIds(client: PoolClient, table: string, ids: string[]) {
    if (!ids.length) {
      await client.query(`DELETE FROM ${table}`);
      return;
    }
    await client.query(`DELETE FROM ${table} WHERE NOT (id = ANY($1::text[]))`, [ids]);
  }

  private async syncRelationalTable(client: PoolClient, namespace: string, records: Array<Record<string, unknown>>) {
    const ids = records.map((r, i) => String(r.id ?? i));

    if (namespace === 'users') {
      await this.deleteRemovedIds(client, 'users', ids);
      for (const value of records) {
        await client.query(
          `INSERT INTO users(id, name, email, university, is_student_verified, swap_credit_balance, reputation_score, password_hash, role)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (id) DO UPDATE SET
             name = EXCLUDED.name,
             email = EXCLUDED.email,
             university = EXCLUDED.university,
             is_student_verified = EXCLUDED.is_student_verified,
             swap_credit_balance = EXCLUDED.swap_credit_balance,
             reputation_score = EXCLUDED.reputation_score,
             password_hash = COALESCE(EXCLUDED.password_hash, users.password_hash),
             role = EXCLUDED.role,
             updated_at = NOW()`,
          [
            value.id, value.name, value.email, value.university ?? null, value.isStudentVerified ?? false,
            value.swapCreditBalance ?? 0, value.reputationScore ?? 0, value.passwordHash ?? null, value.role ?? 'student',
          ],
        );
      }
      return;
    }

    if (namespace === 'listings') {
      await this.deleteRemovedIds(client, 'listings', ids);
      for (const value of records) {
        await client.query(
          `INSERT INTO listings(id, seller_id, title, status, sale_price, listing_data)
           VALUES ($1,$2,$3,$4,$5,$6::jsonb)
           ON CONFLICT (id) DO UPDATE SET
             seller_id = EXCLUDED.seller_id,
             title = EXCLUDED.title,
             status = EXCLUDED.status,
             sale_price = EXCLUDED.sale_price,
             listing_data = EXCLUDED.listing_data,
             updated_at = NOW()`,
          [value.id, value.sellerId, value.title, value.status, value.salePrice ?? 0, JSON.stringify(value)],
        );
      }
      return;
    }

    if (namespace === 'orders') {
      for (const value of records) {
        await client.query(
          `INSERT INTO orders(
             id, order_number, buyer_id, buyer_name, buyer_email, seller_id, item_id, item_title,
             item_price, delivery_fee, discount, total_amount, delivery_address, delivery_option,
             payment_method, payment_status, order_status, stripe_payment_intent_id,
             cancellation_allowed_until, created_at, updated_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16,$17,$18,$19,COALESCE($20, NOW()),COALESCE($21, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             payment_status = EXCLUDED.payment_status,
             order_status = EXCLUDED.order_status,
             stripe_payment_intent_id = EXCLUDED.stripe_payment_intent_id,
             updated_at = NOW()`,
          [
            value.id, value.orderNumber, value.buyerId ?? 'usr_buyer', value.buyerName, value.buyerEmail,
            value.sellerId ?? 'usr_02', value.itemId, value.itemTitle,
            value.itemPrice ?? 0, value.deliveryFee ?? 0, value.discount ?? 0, value.totalAmount ?? 0,
            JSON.stringify(value.deliveryAddress ?? {}), value.deliveryOption ?? 'CAMPUS_PICKUP',
            value.paymentMethod ?? 'STRIPE_CARD', value.paymentStatus ?? 'PENDING', value.orderStatus ?? 'CONFIRMED',
            value.stripePaymentIntentId ?? null, value.cancellationAllowedUntil ?? null,
            value.createdAt ?? null, value.updatedAt ?? null,
          ],
        );
      }
      await this.deleteRemovedIds(client, 'orders', ids);
      return;
    }

    if (namespace === 'payments') {
      await this.deleteRemovedIds(client, 'payments', ids);
      for (const value of records) {
        await client.query(
          `INSERT INTO payments(
             id, order_id, order_number, method, amount, currency,
             stripe_payment_intent_id, stripe_card_brand, stripe_card_last4, status, paid_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             stripe_payment_intent_id = EXCLUDED.stripe_payment_intent_id`,
          [
            value.id, value.orderId, value.orderNumber, value.method ?? 'STRIPE_CARD',
            value.amount ?? 0, value.currency ?? 'BDT', value.stripePaymentIntentId ?? null,
            value.stripeCardBrand ?? null, value.stripeCardLast4 ?? null, value.status ?? 'SUCCEEDED',
            value.paidAt ?? null,
          ],
        );
      }
      return;
    }

    if (namespace === 'swap_offers') {
      await this.deleteRemovedIds(client, 'swap_offers', ids);
      for (const value of records) {
        await client.query(
          `INSERT INTO swap_offers(
             id, offer_number, initiator_id, initiator_name, initiator_item,
             receiver_id, receiver_name, receiver_item, compatibility, status,
             cash_adjustment_bdt, credit_adjustment, ai_rationale, negotiation_message,
             is_escrow_protected, escrow_locked_at, created_at, updated_at
           )
           VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,COALESCE($17, NOW()),COALESCE($18, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             cash_adjustment_bdt = EXCLUDED.cash_adjustment_bdt,
             credit_adjustment = EXCLUDED.credit_adjustment,
             negotiation_message = EXCLUDED.negotiation_message,
             is_escrow_protected = EXCLUDED.is_escrow_protected,
             escrow_locked_at = EXCLUDED.escrow_locked_at,
             updated_at = NOW()`,
          [
            value.id, value.offerNumber, value.initiatorId ?? 'usr_initiator', value.initiatorName,
            JSON.stringify(value.initiatorItem ?? {}), value.receiverId ?? 'usr_receiver', value.receiverName,
            JSON.stringify(value.receiverItem ?? {}), JSON.stringify(value.compatibility ?? {}),
            value.status ?? 'PROPOSED', value.cashAdjustmentBDT ?? 0, value.creditAdjustment ?? 0,
            value.aiRationale ?? null, value.negotiationMessage ?? null, Boolean(value.isEscrowProtected),
            value.escrowLockedAt ?? null, value.createdAt ?? null, value.updatedAt ?? null,
          ],
        );
      }
      return;
    }

    if (namespace === 'rentals') {
      await this.deleteRemovedIds(client, 'rental_bookings', ids);
      for (const value of records) {
        await client.query(
          `INSERT INTO rental_bookings(
             id, booking_number, listing_id, listing_title, renter_id, renter_name, renter_email,
             owner_id, owner_name, start_date, end_date, total_days, daily_rate, total_rental_fee,
             security_deposit, late_fee_per_day, late_days, late_fee_amount, damage_deduction,
             deposit_status, deposit_refunded_amount, status, returned_at, inspection_condition,
             inspection_notes, created_at, updated_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,COALESCE($26, NOW()),COALESCE($27, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             late_days = EXCLUDED.late_days,
             late_fee_amount = EXCLUDED.late_fee_amount,
             damage_deduction = EXCLUDED.damage_deduction,
             deposit_status = EXCLUDED.deposit_status,
             deposit_refunded_amount = EXCLUDED.deposit_refunded_amount,
             status = EXCLUDED.status,
             returned_at = EXCLUDED.returned_at,
             inspection_condition = EXCLUDED.inspection_condition,
             inspection_notes = EXCLUDED.inspection_notes,
             updated_at = NOW()`,
          [
            value.id, value.bookingNumber ?? String(value.id), String(value.listingId), value.listingTitle ?? 'Garment',
            value.renterId ?? 'usr_renter', value.renterName ?? 'Student Renter', value.renterEmail ?? 'renter@rewear.campus',
            value.ownerId ?? 'usr_02', value.ownerName ?? 'Campus Wardrobe',
            value.startDate, value.endDate, value.totalDays ?? 1, value.dailyRate ?? 250, value.totalRentalFee ?? 250,
            value.securityDeposit ?? 500, value.lateFeePerDay ?? 100, value.lateDays ?? 0, value.lateFeeAmount ?? 0,
            value.damageDeduction ?? 0, value.depositStatus ?? 'HELD', value.depositRefundedAmount ?? 0,
            value.status ?? 'CONFIRMED', value.returnedAt ?? null, value.inspectionCondition ?? null,
            value.inspectionNotes ?? null, value.createdAt ?? null, value.updatedAt ?? null,
          ],
        );
      }
      return;
    }

    if (namespace === 'shipments') {
      await this.deleteRemovedIds(client, 'shipments', ids);
      for (const value of records) {
        await client.query(
          `INSERT INTO shipments(
             id, tracking_number, reference_type, reference_id, item_title, type, courier_provider,
             is_simulated, sender_name, sender_location, recipient_name, recipient_location,
             return_tracking_number, delivery_confirmed_by_recipient, status, timeline,
             pickup_requested_at, estimated_delivery, actual_delivery_at, created_at, updated_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,COALESCE($17, NOW()),$18,$19,COALESCE($20, NOW()),COALESCE($21, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             return_tracking_number = EXCLUDED.return_tracking_number,
             delivery_confirmed_by_recipient = EXCLUDED.delivery_confirmed_by_recipient,
             status = EXCLUDED.status,
             timeline = EXCLUDED.timeline,
             actual_delivery_at = EXCLUDED.actual_delivery_at,
             updated_at = NOW()`,
          [
            value.id, value.trackingNumber, value.referenceType, value.referenceId, value.itemTitle,
            value.type, value.courierProvider ?? 'ReWear Campus Courier', Boolean(value.isSimulated ?? true),
            value.senderName, value.senderLocation, value.recipientName, value.recipientLocation,
            value.returnTrackingNumber ?? null, Boolean(value.deliveryConfirmedByRecipient),
            value.status, JSON.stringify(value.timeline ?? []),
            value.pickupRequestedAt ?? null, value.estimatedDelivery ?? null, value.actualDeliveryAt ?? null,
            value.createdAt ?? null, value.updatedAt ?? null,
          ],
        );
      }
      return;
    }

    if (namespace === 'disputes') {
      await this.deleteRemovedIds(client, 'disputes', ids);
      for (const value of records) {
        await client.query(
          `INSERT INTO disputes(
             id, case_number, reference_type, reference_id, item_title, transaction_amount_bdt,
             category, title, description, reported_by_name, reported_by_email, against_party_name,
             status, evidence, admin_notes, resolution_summary, remedy_type, refund_amount_bdt,
             resolved_by, resolved_at, created_at, updated_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15,$16,$17,$18,$19,$20,COALESCE($21, NOW()),COALESCE($22, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             evidence = EXCLUDED.evidence,
             admin_notes = EXCLUDED.admin_notes,
             resolution_summary = EXCLUDED.resolution_summary,
             remedy_type = EXCLUDED.remedy_type,
             refund_amount_bdt = EXCLUDED.refund_amount_bdt,
             resolved_by = EXCLUDED.resolved_by,
             resolved_at = EXCLUDED.resolved_at,
             updated_at = NOW()`,
          [
            value.id, value.caseNumber, value.referenceType, value.referenceId, value.itemTitle,
            value.transactionAmountBDT ?? 0, value.category, value.title, value.description,
            value.reportedByName, value.reportedByEmail, value.againstPartyName,
            value.status, JSON.stringify(value.evidence ?? []), value.adminNotes ?? null,
            value.resolutionSummary ?? null, value.remedyType ?? null, value.refundAmountBDT ?? 0,
            value.resolvedBy ?? null, value.resolvedAt ?? null, value.createdAt ?? null, value.updatedAt ?? null,
          ],
        );
      }
    }
  }

  async save<T extends { id?: string }>(namespace: string, records: T[]): Promise<void> {
    if (!this.pool) {
      this.memoryState.set(namespace, records);
      return;
    }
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
      await this.syncRelationalTable(client, namespace, records as Array<Record<string, unknown>>);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
