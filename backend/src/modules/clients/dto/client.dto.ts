import {
  IsString,
  IsArray,
  ValidateNested,
  IsOptional,
  IsEnum,
  MaxLength,
  MinLength,
  IsNotEmpty,
  IsEmail,
  IsPhoneNumber,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ClientStatus } from '../entities/client.entity';
import { ContactType } from '../entities/client-contact.entity';

export class ClientContactDto {
  @IsEnum(ContactType)
  @IsNotEmpty()
  type!: ContactType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  value!: string;
}

export class CreateClientDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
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
  @MinLength(3)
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
