export enum ShipmentStatus {
  PICKUP_REQUESTED = 'PICKUP_REQUESTED',
  PICKED_UP = 'PICKED_UP',
  IN_TRANSIT = 'IN_TRANSIT',
  OUT_FOR_DELIVERY = 'OUT_FOR_DELIVERY',
  DELIVERED = 'DELIVERED',
  RETURN_REQUESTED = 'RETURN_REQUESTED',
  RETURN_IN_TRANSIT = 'RETURN_IN_TRANSIT',
  RETURN_RECEIVED = 'RETURN_RECEIVED',
}

export type ShipmentType =
  | 'ORDER_DELIVERY'
  | 'SWAP_DISPATCH'
  | 'RENTAL_DELIVERY'
  | 'RENTAL_RETURN'
  | 'CAMPUS_PICKUP';

export interface ShipmentEvent {
  status: ShipmentStatus;
  location: string;
  note: string;
  timestamp: Date;
}

export interface ShipmentNotification {
  id: string;
  shipmentId: string;
  trackingNumber: string;
  message: string;
  type: 'PICKUP' | 'TRANSIT' | 'DELIVERY' | 'RETURN';
  sentAt: Date;
  read: boolean;
}

export class ShipmentEntity {
  id: string;
  trackingNumber: string;
  referenceType: 'ORDER' | 'SWAP' | 'RENTAL';
  referenceId: string;
  itemTitle: string;
  type: ShipmentType;
  courierProvider: string;
  isSimulated: boolean;
  senderName: string;
  senderLocation: string;
  recipientName: string;
  recipientLocation: string;
  pickupRequestedAt: Date;
  estimatedDelivery: Date;
  actualDeliveryAt?: Date;
  deliveryConfirmedByRecipient: boolean;
  returnTrackingNumber?: string;
  status: ShipmentStatus;
  timeline: ShipmentEvent[];
  createdAt: Date;
  updatedAt: Date;
}
