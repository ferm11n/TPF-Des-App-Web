import {
  IsString,
  IsArray,
  ValidateNested,
  IsOptional,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ClientStatus } from '../entities/client.entity';
import { ContactType } from '../entities/client-contact.entity';

export class ClientContactDto {
  @IsEnum(ContactType)
  type!: ContactType;

  @IsString()
  @MaxLength(100)
  value!: string;
}

export class CreateClientDto {
  @IsString()
  @MaxLength(150)
  name!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ClientContactDto)
  @IsOptional()
  contacts?: ClientContactDto[];
}

export class UpdateClientDto {
  @IsString()
  @MaxLength(150)
  @IsOptional()
  name?: string;

  @IsEnum(ClientStatus)
  @IsOptional()
  status?: ClientStatus;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ClientContactDto)
  @IsOptional()
  contacts?: ClientContactDto[];
}
