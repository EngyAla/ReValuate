import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { UploadedFile as UploadedImage } from '../common/types/http';
import { avatarUploadOptions } from './avatar-upload.config';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

const PROFILE_EXAMPLE = {
  data: {
    id: '0f8c5f4a-6a1c-4f2e-9c4b-2d1f0a9b8c7d',
    fullName: 'Nour Ahmed',
    email: 'nour@example.com',
    city: 'Cairo',
    country: 'Egypt',
    profileImageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/smart-thrift-store/profiles/user.jpg',
    roleLabel: 'Buyer & seller',
    createdAt: '2026-02-14T09:31:00.000Z',
  },
};

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Read the signed-in member profile' })
  @ApiOkResponse({ description: 'Current profile', schema: { example: PROFILE_EXAMPLE } })
  @ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
  getProfile(@CurrentUser('id') userId: string) {
    return this.usersService.getProfile(userId);
  }

  @Patch('me')
  @ApiOperation({
    summary: 'Update the signed-in member profile',
    description: 'Accepts fullName, email and city only; at least one field is required.',
  })
  @ApiOkResponse({ description: 'Updated profile', schema: { example: PROFILE_EXAMPLE } })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'EMAIL_ALREADY_REGISTERED' })
  @ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
  updateProfile(@CurrentUser('id') userId: string, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Post('me/avatar')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file', avatarUploadOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload or replace the profile image' })
  @ApiCreatedResponse({
    description: 'Image stored in Cloudinary',
    schema: { example: { data: { profileImageUrl: 'https://res.cloudinary.com/…/avatar.jpg' } } },
  })
  @ApiUnsupportedMediaTypeResponse({ description: 'UNSUPPORTED_MEDIA_TYPE' })
  @ApiPayloadTooLargeResponse({ description: 'FILE_TOO_LARGE' })
  @ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
  uploadAvatar(
    @CurrentUser('id') userId: string,
    @UploadedFile() file: UploadedImage | undefined,
  ) {
    return this.usersService.updateAvatar(userId, file);
  }

  @Delete('me/avatar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove the profile image' })
  @ApiOkResponse({
    description: 'Image removed',
    schema: { example: { data: { message: 'Avatar deleted successfully.' } } },
  })
  @ApiUnauthorizedResponse({ description: 'UNAUTHENTICATED' })
  async removeAvatar(@CurrentUser('id') userId: string) {
    await this.usersService.removeAvatar(userId);
    return { message: 'Avatar deleted successfully.' };
  }
}
