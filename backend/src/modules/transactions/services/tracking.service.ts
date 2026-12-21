import { Injectable, BadRequestException, NotFoundException, Optional } from '@nestjs/common';
import {
  ShipmentEntity,
  ShipmentNotification,
  ShipmentStatus,
} from '../entities/shipment.entity';
import { AdvanceShipmentStatusDto, CreateShipmentDto } from '../dto/shipment.dto';
import { PostgresStateStore } from '../../../database/postgres-state.store';
import { CheckoutService } from './checkout.service';
import { Member4Service } from '../../member4/member4.service';

const FORWARD_SEQUENCE: ShipmentStatus[] = [
  ShipmentStatus.PICKUP_REQUESTED,
  ShipmentStatus.PICKED_UP,
  ShipmentStatus.IN_TRANSIT,
  ShipmentStatus.OUT_FOR_DELIVERY,
  ShipmentStatus.DELIVERED,
];

const RETURN_SEQUENCE: ShipmentStatus[] = [
  ShipmentStatus.RETURN_REQUESTED,
  ShipmentStatus.RETURN_IN_TRANSIT,
  ShipmentStatus.RETURN_RECEIVED,
];

@Injectable()
export class TrackingService {
  private loaded = false;
  constructor(
    @Optional() private readonly state?: PostgresStateStore,
    @Optional() private readonly checkoutService?: CheckoutService,
    @Optional() private readonly member4Service?: Member4Service,
  ) {}

  private shipments: ShipmentEntity[] = [
    {
      id: 'shp_seed_01',
      trackingNumber: 'RWR-TRK-2026-8841',
      referenceType: 'ORDER',
      referenceId: 'ORD-2026-9481',
      itemTitle: 'Vintage Corduroy Oversized Jacket',
      type: 'CAMPUS_PICKUP',
      courierProvider: 'ReWear Campus Courier (Simulated)',
      isSimulated: true,
      senderName: 'Zerin Tasnim',
      senderLocation: 'Dhaka University, TSC Hub',
      recipientName: 'Mehedi Hasan',
      recipientLocation: 'BRAC University, Building 2, Level 5',
      pickupRequestedAt: new Date(Date.now() - 1000 * 60 * 60 * 10),
      estimatedDelivery: new Date(Date.now() + 1000 * 60 * 60 * 4),
      deliveryConfirmedByRecipient: false,
      status: ShipmentStatus.OUT_FOR_DELIVERY,
      timeline: [
        {
          status: ShipmentStatus.PICKUP_REQUESTED,
          location: 'Dhaka University, TSC Hub',
          note: 'Pickup scheduled by seller for campus courier collection.',
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 10),
        },
        {
          status: ShipmentStatus.PICKED_UP,
          location: 'Dhaka University Hub',
          note: 'Parcel sealed in reusable cloth mailer and scanned.',
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 7),
        },
        {
          status: ShipmentStatus.IN_TRANSIT,
          location: 'Mohakhali Sorting Point',
          note: 'En route via electric campus shuttle.',
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 3),
        },
        {
          status: ShipmentStatus.OUT_FOR_DELIVERY,
          location: 'Merul Badda Campus Gate',
          note: 'Rider approaching Building 2 drop-off desk.',
          timestamp: new Date(Date.now() - 1000 * 60 * 40),
        },
      ],
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 10),
      updatedAt: new Date(Date.now() - 1000 * 60 * 40),
    },
    {
      id: 'shp_seed_02',
      trackingNumber: 'RWR-TRK-2026-5219',
      referenceType: 'RENTAL',
      referenceId: 'RNT-2026-3988',
      itemTitle: 'Minimalist Oversized Wool Blazer',
      type: 'RENTAL_RETURN',
      courierProvider: 'Pathao / ReWear Demo Courier (Simulated)',
      isSimulated: true,
      senderName: 'Sadia Rahman',
      senderLocation: 'Dhaka University, Rokeya Hall',
      recipientName: 'Tanjim Ahmed',
      recipientLocation: 'NSU Main Campus Hub',
      pickupRequestedAt: new Date(Date.now() - 1000 * 60 * 60 * 5),
      estimatedDelivery: new Date(Date.now() + 1000 * 60 * 60 * 12),
      deliveryConfirmedByRecipient: false,
      returnTrackingNumber: 'RWR-RET-2026-5219',
      status: ShipmentStatus.RETURN_REQUESTED,
      timeline: [
        {
          status: ShipmentStatus.RETURN_REQUESTED,
          location: 'Dhaka University, Rokeya Hall',
          note: 'Rental return pickup requested after occasion ended.',
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5),
        },
      ],
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5),
      updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 5),
    },
  ];

  private notifications: ShipmentNotification[] = [
    {
      id: 'ntf_seed_01',
      shipmentId: 'shp_seed_01',
      trackingNumber: 'RWR-TRK-2026-8841',
      message: 'Your parcel RWR-TRK-2026-8841 is out for delivery near Merul Badda Campus Gate.',
      type: 'DELIVERY',
      sentAt: new Date(Date.now() - 1000 * 60 * 40),
      read: false,
    },
    {
      id: 'ntf_seed_02',
      shipmentId: 'shp_seed_02',
      trackingNumber: 'RWR-TRK-2026-5219',
      message: 'Rental return pickup scheduled for Minimalist Oversized Wool Blazer (RWR-TRK-2026-5219).',
      type: 'RETURN',
      sentAt: new Date(Date.now() - 1000 * 60 * 60 * 5),
      read: false,
    },
  ];

  private async ensureLoaded() {
    if (this.loaded) return;
    if (!this.state) { this.loaded = true; return; }
    this.shipments = await this.state.load('shipments', this.shipments);
    this.notifications = await this.state.load('shipment_notifications', this.notifications);
    this.loaded = true;
  }
  private async persist() {
    if (!this.state) return;
    await this.state.save('shipments', this.shipments);
    await this.state.save('shipment_notifications', this.notifications);
  }

  private pushNotification(
    shipment: ShipmentEntity,
    message: string,
    type: ShipmentNotification['type'],
  ) {
    this.notifications.unshift({
      id: `ntf_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      shipmentId: shipment.id,
      trackingNumber: shipment.trackingNumber,
      message,
      type,
      sentAt: new Date(),
      read: false,
    });
  }

  async getAllShipments(): Promise<ShipmentEntity[]> {
    await this.ensureLoaded();
    return this.shipments;
  }

  async getShipmentByIdOrTracking(key: string): Promise<ShipmentEntity> {
    await this.ensureLoaded();
    const clean = key.trim().toLowerCase();
    const found = this.shipments.find(
      (s) =>
        s.id.toLowerCase() === clean ||
        s.trackingNumber.toLowerCase() === clean ||
        (s.returnTrackingNumber && s.returnTrackingNumber.toLowerCase() === clean) ||
        s.referenceId.toLowerCase() === clean,
    );
    if (!found) throw new NotFoundException(`No shipment found matching "${key}".`);
    return found;
  }

  async createShipment(dto: CreateShipmentDto): Promise<ShipmentEntity> {
    await this.ensureLoaded();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const isReturn = dto.type === 'RENTAL_RETURN';
    const initialStatus = isReturn
      ? ShipmentStatus.RETURN_REQUESTED
      : ShipmentStatus.PICKUP_REQUESTED;
    const trackingNumber = isReturn
      ? `RWR-RET-2026-${randomSuffix}`
      : `RWR-TRK-2026-${randomSuffix}`;

    const shipment: ShipmentEntity = {
      id: `shp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      trackingNumber,
      referenceType: dto.referenceType,
      referenceId: dto.referenceId,
      itemTitle: dto.itemTitle,
      type: dto.type,
      courierProvider: dto.courierProvider || 'ReWear Campus Courier (Simulated)',
      isSimulated: true,
      senderName: dto.senderName,
      senderLocation: dto.senderLocation,
      recipientName: dto.recipientName,
      recipientLocation: dto.recipientLocation,
      pickupRequestedAt: new Date(),
      estimatedDelivery: new Date(Date.now() + 1000 * 60 * 60 * 24),
      deliveryConfirmedByRecipient: false,
      returnTrackingNumber: isReturn ? trackingNumber : undefined,
      status: initialStatus,
      timeline: [
        {
          status: initialStatus,
          location: dto.senderLocation,
          note: isReturn
            ? 'Rental return pickup request logged (simulated courier workflow).'
            : 'Pickup request submitted to campus courier (simulated workflow).',
          timestamp: new Date(),
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.shipments.unshift(shipment);
    this.pushNotification(
      shipment,
      `${isReturn ? 'Return pickup' : 'Pickup'} requested for "${shipment.itemTitle}" (${shipment.trackingNumber}).`,
      isReturn ? 'RETURN' : 'PICKUP',
    );
    await this.persist();
    return shipment;
  }

  async advanceStatus(id: string, dto: AdvanceShipmentStatusDto): Promise<ShipmentEntity> {
    const shipment = await this.getShipmentByIdOrTracking(id);
    const validStatuses = Object.values(ShipmentStatus);
    if (!validStatuses.includes(dto.status)) {
      throw new BadRequestException(`Invalid shipment status: ${dto.status}`);
    }

    shipment.status = dto.status;
    shipment.timeline.push({
      status: dto.status,
      location: dto.location,
      note: dto.note || `Status updated to ${dto.status.replace(/_/g, ' ')}.`,
      timestamp: new Date(),
    });
    if (dto.status === ShipmentStatus.DELIVERED || dto.status === ShipmentStatus.RETURN_RECEIVED) {
      shipment.actualDeliveryAt = new Date();
    }
    shipment.updatedAt = new Date();

    const notifType: ShipmentNotification['type'] =
      dto.status.startsWith('RETURN')
        ? 'RETURN'
        : dto.status === ShipmentStatus.DELIVERED
        ? 'DELIVERY'
        : dto.status === ShipmentStatus.PICKED_UP
        ? 'PICKUP'
        : 'TRANSIT';

    this.pushNotification(
      shipment,
      `${shipment.trackingNumber} updated: ${dto.status.replace(/_/g, ' ')} at ${dto.location}.`,
      notifType,
    );
    await this.persist();
    return shipment;
  }

  // Convenience action for the simulated courier stepper
  async stepNextStatus(id: string): Promise<ShipmentEntity> {
    const shipment = await this.getShipmentByIdOrTracking(id);
    const sequence = shipment.type === 'RENTAL_RETURN' ? RETURN_SEQUENCE : FORWARD_SEQUENCE;
    const idx = sequence.indexOf(shipment.status);
    if (idx === -1 || idx >= sequence.length - 1) {
      throw new BadRequestException(`Shipment ${shipment.trackingNumber} is already at its final status (${shipment.status}).`);
    }
    const next = sequence[idx + 1];
    const location =
      next === ShipmentStatus.DELIVERED || next === ShipmentStatus.RETURN_RECEIVED
        ? shipment.recipientLocation
        : next === ShipmentStatus.PICKED_UP
        ? shipment.senderLocation
        : 'Dhaka Campus Hub';

    return this.advanceStatus(shipment.id, {
      status: next,
      location,
      note: `[Simulated Courier] Automated milestone update: ${next.replace(/_/g, ' ')}.`,
    });
  }

  async confirmDelivery(id: string): Promise<ShipmentEntity> {
    const shipment = await this.getShipmentByIdOrTracking(id);
    shipment.deliveryConfirmedByRecipient = true;
    const finalStatus =
      shipment.type === 'RENTAL_RETURN' ? ShipmentStatus.RETURN_RECEIVED : ShipmentStatus.DELIVERED;
    shipment.status = finalStatus;
    shipment.actualDeliveryAt = new Date();
    shipment.timeline.push({
      status: finalStatus,
      location: shipment.recipientLocation,
      note: 'Recipient confirmed receipt of garment.',
      timestamp: new Date(),
    });
    shipment.updatedAt = new Date();

    this.pushNotification(
      shipment,
      `Delivery confirmed by recipient for ${shipment.trackingNumber} ("${shipment.itemTitle}").`,
      shipment.type === 'RENTAL_RETURN' ? 'RETURN' : 'DELIVERY',
    );
    await this.persist();

    // Cross-module PostgreSQL integration: mark order DELIVERED and record completed order in Member 4 Trust Center
    if (shipment.referenceType === 'ORDER' && this.checkoutService) {
      try {
        const order = await this.checkoutService.markOrderDelivered(shipment.referenceId);
        if (order && this.member4Service) {
          await this.member4Service.recordCompletedOrder(order.orderNumber, order.buyerEmail, order.sellerId);
        }
      } catch {
        // Non-blocking if Member 4 DB is not initialized in isolated unit tests
      }
    }

    return shipment;
  }

  async initiateRentalReturn(id: string): Promise<ShipmentEntity> {
    const original = await this.getShipmentByIdOrTracking(id);
    if (original.referenceType !== 'RENTAL') {
      throw new BadRequestException('Return tracking legs can only be created for rental shipments.');
    }
    const returnShipment = await this.createShipment({
      referenceType: 'RENTAL',
      referenceId: original.referenceId,
      itemTitle: original.itemTitle,
      type: 'RENTAL_RETURN',
      courierProvider: original.courierProvider,
      senderName: original.recipientName,
      senderLocation: original.recipientLocation,
      recipientName: original.senderName,
      recipientLocation: original.senderLocation,
    });
    original.returnTrackingNumber = returnShipment.trackingNumber;
    original.updatedAt = new Date();
    await this.persist();
    return returnShipment;
  }

  async getNotifications(): Promise<ShipmentNotification[]> {
    await this.ensureLoaded();
    return this.notifications;
  }

  async markNotificationRead(notificationId: string): Promise<ShipmentNotification> {
    await this.ensureLoaded();
    const found = this.notifications.find((n) => n.id === notificationId);
    if (!found) throw new NotFoundException(`Notification ${notificationId} not found.`);
    found.read = true;
    await this.persist();
    return found;
  }
}
