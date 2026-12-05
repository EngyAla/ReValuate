import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'nour@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'Thrift2026' })
  @IsString()
  @MinLength(1, { message: 'password must not be empty' })
  @MaxLength(72)
  password!: string;

  @ApiPropertyOptional({
    example: true,
    default: false,
    description: 'Extends the refresh session from 7 to 30 days.',
  })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
