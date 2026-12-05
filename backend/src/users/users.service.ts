import { HttpStatus, Inject, Injectable } from '@nestjs/common';

import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { UploadedFile } from '../common/types/http';
import { normalizeEmail } from '../common/utils/email.util';
import { detectImageMimeType } from '../common/utils/image-signature.util';
import {
  isRecordNotFoundError,
  isUniqueConstraintError,
} from '../common/utils/prisma-error.util';
import type { AppConfig } from '../config/configuration';
import { APP_CONFIG } from '../config/config.module';
import type { Prisma, User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AVATAR_ALLOWED_MIME_TYPES } from './avatar-upload.config';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfilePayload, toProfileResponse } from './user.mapper';

export interface AvatarPayload {
  profileImageUrl: string;
}

/**
 * Profile read/update only. Credentials, sessions and password resets belong to
 * `AuthService`; keeping them apart means a profile change can never touch a
 * password hash.
 */
@Injectable()
export class UsersService {
  private readonly maxAvatarBytes: number;
  private readonly cloudinary: CloudinaryService;

  constructor(
    private readonly prisma: PrismaService,
    cloudinary: CloudinaryService,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    this.cloudinary = cloudinary;
    this.maxAvatarBytes = config.uploads.avatarMaxBytes;
  }

  async getProfile(userId: string): Promise<ProfilePayload> {
    const user = await this.findUserOrThrow(userId);
    return toProfileResponse(user);
  }

  /**
   * Only the three declared profile fields are copied onto the update payload.
   * The DTO whitelist already rejects unknown keys, so `passwordHash`, `id` or
   * `country` can never be mass-assigned here.
   */
  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<ProfilePayload> {
    const data: Prisma.UserUpdateInput = {};

    if (dto.fullName !== undefined) {
      data.fullName = dto.fullName;
    }
    if (dto.city !== undefined) {
      data.city = dto.city;
    }
    if (dto.email !== undefined) {
      data.email = normalizeEmail(dto.email);
    }
    if (Object.keys(data).length === 0) {
      throw AppException.validation([
        { field: 'body', message: 'At least one of fullName, email or city must be provided.' },
      ]);
    }

    try {
      const user = await this.prisma.user.update({ where: { id: userId }, data });
      return toProfileResponse(user);
    } catch (error) {
      if (isUniqueConstraintError(error, 'email')) {
        throw new AppException(
          ErrorCode.EMAIL_ALREADY_REGISTERED,
          'That email is already used by another account.',
          HttpStatus.CONFLICT,
        );
      }
      if (isRecordNotFoundError(error)) {
        throw AppException.notFound('Account not found.');
      }
      throw error;
    }
  }

  /**
   * Uploads a new avatar and removes the previous asset.
   *
   * The declared MIME type and the file extension are ignored on purpose: the
   * bytes themselves decide, and only JPEG/PNG/WebP survive.
   */
  async updateAvatar(userId: string, file: UploadedFile | undefined): Promise<AvatarPayload> {
    if (!file) {
      throw AppException.validation([{ field: 'file', message: 'An image file is required.' }]);
    }

    if (file.size > this.maxAvatarBytes) {
      throw new AppException(
        ErrorCode.FILE_TOO_LARGE,
        `The image must be smaller than ${Math.round(this.maxAvatarBytes / (1024 * 1024))} MB.`,
        HttpStatus.PAYLOAD_TOO_LARGE,
      );
    }

    const detectedType = detectImageMimeType(file.buffer);
    if (!detectedType || !AVATAR_ALLOWED_MIME_TYPES.includes(detectedType)) {
      throw new AppException(
        ErrorCode.UNSUPPORTED_MEDIA_TYPE,
        'Only JPG, PNG or WebP images are accepted.',
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      );
    }

    const user = await this.findUserOrThrow(userId);

    // Fails with 503 IMAGE_STORAGE_NOT_CONFIGURED when Cloudinary is unset.
    const uploaded = await this.cloudinary.uploadProfileImage(file.buffer, userId);

    let updated: User;
    try {
      updated = await this.prisma.user.update({
        where: { id: userId },
        data: {
          profileImageUrl: uploaded.url,
          profileImagePublicId: uploaded.publicId,
        },
      });
    } catch (error) {
      // Do not leave an orphaned asset behind when the database write fails.
      await this.cloudinary.deleteImage(uploaded.publicId);
      throw error;
    }

    if (user.profileImagePublicId && user.profileImagePublicId !== uploaded.publicId) {
      await this.cloudinary.deleteImage(user.profileImagePublicId);
    }

    return { profileImageUrl: updated.profileImageUrl ?? uploaded.url };
  }

  /** Clears the avatar and deletes the stored asset. Idempotent. */
  async removeAvatar(userId: string): Promise<void> {
    const user = await this.findUserOrThrow(userId);

    if (!user.profileImageUrl && !user.profileImagePublicId) {
      return;
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { profileImageUrl: null, profileImagePublicId: null },
    });

    await this.cloudinary.deleteImage(user.profileImagePublicId);
  }

  private async findUserOrThrow(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw AppException.notFound('Account not found.');
    }
    return user;
  }
}
