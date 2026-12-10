import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    example: '9f1c0b6d…',
    description: 'The opaque refresh token returned by login/register/refresh.',
  })
  @IsString()
  @MinLength(20)
  @MaxLength(512)
  refreshToken!: string;
}
