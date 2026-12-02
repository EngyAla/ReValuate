import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';


export class UpdateProfileDto {
  @ApiProperty({ example: 'Nour Ahmed', minLength: 2, maxLength: 80, required: false })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  fullName?: string;

  @ApiProperty({ example: 'nour@example.com', required: false })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(254)
  email?: string;

  @ApiProperty({
    example: 'Cairo',
    required: false,
    nullable: true,
    description: 'Send `null` to clear the stored city.',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  city?: string | null;
}
