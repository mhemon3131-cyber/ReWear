import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ShipmentStatus, ShipmentType } from '../entities/shipment.entity';

export class CreateShipmentDto {
  @IsNotEmpty()
  @IsString()
  referenceType: 'ORDER' | 'SWAP' | 'RENTAL';

  @IsNotEmpty()
  @IsString()
  referenceId: string;

  @IsNotEmpty()
  @IsString()
  itemTitle: string;

  @IsNotEmpty()
  @IsString()
  type: ShipmentType;

  @IsOptional()
  @IsString()
  courierProvider?: string;

  @IsNotEmpty()
  @IsString()
  senderName: string;

  @IsNotEmpty()
  @IsString()
  senderLocation: string;

  @IsNotEmpty()
  @IsString()
  recipientName: string;

  @IsNotEmpty()
  @IsString()
  recipientLocation: string;
}

export class AdvanceShipmentStatusDto {
  @IsNotEmpty()
  @IsString()
  status: ShipmentStatus;

  @IsNotEmpty()
  @IsString()
  location: string;

  @IsOptional()
  @IsString()
  note?: string;
}
