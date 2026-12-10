import { UnsupportedMediaTypeException } from '@nestjs/common';
import { memoryStorage } from 'multer';

import { envInt } from '../config/env';

export const AVATAR_MAX_BYTES = envInt('UPLOAD_AVATAR_MAX_BYTES', 5 * 1024 * 1024);
export const AVATAR_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Multer options for the avatar endpoint.
 *
 * `memoryStorage` keeps the bytes in RAM so the service can inspect the magic
 * bytes before anything leaves the process; files are never written to disk.
 * The MIME filter is a cheap first pass only - it is attacker controlled, so
 * `UsersService` re-validates the actual content.
 */
export const avatarUploadOptions = {
  storage: memoryStorage(),
  limits: {
    fileSize: AVATAR_MAX_BYTES,
    files: 1,
    fields: 5,
  },
  fileFilter: (
    _request: unknown,
    file: { mimetype: string },
    callback: (error: Error | null, acceptFile: boolean) => void,
  ): void => {
    if (!AVATAR_ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      callback(
        new UnsupportedMediaTypeException('Only JPG, PNG or WebP images are accepted.'),
        false,
      );
      return;
    }
    callback(null, true);
  },
};
