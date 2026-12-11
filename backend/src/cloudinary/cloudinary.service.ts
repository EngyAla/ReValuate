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
  private readonly productFolder: string;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    const settings = config.cloudinary;
    const baseFolder = (settings.folder || 'smart-thrift-store').replace(/\/+$/, '');

    this.configured = Boolean(
      settings.cloudName && settings.apiKey && settings.apiSecret,
    );
    this.profileFolder = `${baseFolder}/profiles`;
    this.productFolder = `${baseFolder}/products`;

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
    return this.upload(buffer, this.profileFolder, `user-${userId}-${Date.now()}`, 'profile image');
  }

  /**
   * Listing photos live in their own folder so an accidental profile-image
   * purge can never touch them. The index keeps the upload order stable, which
   * is what decides the cover image.
   */
  async uploadProductImage(
    buffer: Buffer,
    ownerId: string,
    index: number,
  ): Promise<StoredImage> {
    const suffix = `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`;
    return this.upload(buffer, this.productFolder, `product-${ownerId}-${suffix}`, 'product image');
  }

  private async upload(
    buffer: Buffer,
    folder: string,
    publicId: string,
    label: string,
  ): Promise<StoredImage> {
    if (!this.configured) {
      throw new AppException(
        ErrorCode.IMAGE_STORAGE_NOT_CONFIGURED,
        'Image storage is not configured on the server.',
        503,
      );
    }

    return new Promise<StoredImage>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          resource_type: 'image',
          overwrite: false,
          invalidate: true,
        },
        (error, result) => {
          if (error || !result) {
            this.logger.error(
              `Cloudinary upload failed for ${label}: ${error?.message ?? 'no result returned'}`,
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

      uploadStream.end(buffer);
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
