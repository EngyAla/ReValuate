import { UnsupportedMediaTypeException } from '@nestjs/common';
import { memoryStorage } from 'multer';

import { envInt } from '../config/env';

export const PRODUCT_IMAGE_MAX_BYTES = envInt(
  'UPLOAD_PRODUCT_IMAGE_MAX_BYTES',
  10 * 1024 * 1024,
);
export const PRODUCT_IMAGE_MIN_COUNT = 1;
export const PRODUCT_IMAGE_MAX_COUNT = 6;
export const PRODUCT_IMAGE_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Multer options for `POST /products`.
 *
 * Two things differ from the avatar uploader on purpose:
 *
 * - `files` is a hard transport ceiling above the business limit, so a request
 *   carrying seven photos is answered with `IMAGE_LIMIT_REACHED` and a message
 *   that says "at most 6" instead of a raw multer error;
 * - `fieldSize` leaves room for the JSON `payload` part next to the files.
 *
 * The MIME filter is a cheap first pass only. `ProductsService` re-reads the
 * magic bytes, because the declared MIME type is attacker controlled.
 */
export const productImagesUploadOptions = {
  storage: memoryStorage(),
  limits: {
    fileSize: PRODUCT_IMAGE_MAX_BYTES,
    files: 10,
    fields: 5,
    fieldSize: 64 * 1024,
  },
  fileFilter: (
    _request: unknown,
    file: { mimetype: string },
    callback: (error: Error | null, acceptFile: boolean) => void,
  ): void => {
    if (!PRODUCT_IMAGE_ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      callback(
        new UnsupportedMediaTypeException('Only JPG, PNG or WebP images are accepted.'),
        false,
      );
      return;
    }
    callback(null, true);
  },
};
