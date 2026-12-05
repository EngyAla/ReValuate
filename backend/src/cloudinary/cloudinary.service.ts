import { Inject, Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';

import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { AppConfig } from '../config/configuration';
import { APP_CONFIG } from '../config/config.module';

export interface StoredImage {
  url: string;
  publicId: string;
}


@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly configured: boolean;
  private readonly profileFolder: string;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    const settings = config.cloudinary;

    this.configured = Boolean(
      settings.cloudName && settings.apiKey && settings.apiSecret,
    );
    this.profileFolder = `${(settings.folder || 'smart-thrift-store').replace(/\/+$/, '')}/profiles`;

    if (this.configured) {
      cloudinary.config({
        cloud_name: settings.cloudName,
        api_key: settings.apiKey,
        api_secret: settings.apiSecret,
        secure: true,
      });
    } else {
      this.logger.warn(
        'Cloudinary credentials are incomplete - profile image uploads are disabled.',
      );
    }
  }

  get isConfigured(): boolean {
    return this.configured;
  }

  async uploadProfileImage(buffer: Buffer, userId: string): Promise<StoredImage> {
    if (!this.configured) {
      throw new AppException(
        ErrorCode.IMAGE_STORAGE_NOT_CONFIGURED,
        'Profile image storage is not configured on the server.',
        503,
      );
    }

    return new Promise<StoredImage>((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          folder: this.profileFolder,
          public_id: `user-${userId}-${Date.now()}`,
          resource_type: 'image',
          overwrite: false,
          invalidate: true,
        },
        (error, result) => {
          if (error || !result) {
            this.logger.error(
              `Cloudinary upload failed for user ${userId}: ${error?.message ?? 'no result returned'}`,
            );
            reject(
              new AppException(
                ErrorCode.UPLOAD_FAILED,
                'The image could not be uploaded. Please try again.',
                502,
              ),
            );
            return;
          }

          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );

      upload.end(buffer);
    });
  }

  async deleteImage(publicId: string | null | undefined): Promise<void> {
    if (!this.configured || !publicId) {
      return;
    }

    try {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });
    } catch (error) {
      this.logger.warn(
        `Could not delete Cloudinary asset ${publicId}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
  }
}
