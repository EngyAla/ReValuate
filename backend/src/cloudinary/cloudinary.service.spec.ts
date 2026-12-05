import { v2 as cloudinary } from 'cloudinary';

import { AppException } from '../common/exceptions/app.exception';
import type { AppConfig } from '../config/configuration';
import { CloudinaryService } from './cloudinary.service';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn(),
    },
  },
}));

const mockedCloudinary = cloudinary as unknown as {
  config: jest.Mock;
  uploader: { upload_stream: jest.Mock; destroy: jest.Mock };
};

const createAppConfig = (
  cloudName: string,
  apiKey: string,
  apiSecret: string,
  folder = 'smart-thrift-store',
): AppConfig => ({ cloudinary: { cloudName, apiKey, apiSecret, folder } }) as unknown as AppConfig;

describe('CloudinaryService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('when credentials are missing', () => {
    let service: CloudinaryService;

    beforeEach(() => {
      service = new CloudinaryService(createAppConfig('', '', ''));
    });

    it('stays unconfigured without touching the SDK', () => {
      expect(service.isConfigured).toBe(false);
      expect(mockedCloudinary.config).not.toHaveBeenCalled();
    });

    it('rejects uploads with a 503 configuration error', async () => {
      await expect(service.uploadProfileImage(Buffer.from('x'), 'user-1')).rejects.toMatchObject({
        code: 'IMAGE_STORAGE_NOT_CONFIGURED',
        status: 503,
      });
      expect(mockedCloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    });

    it('ignores deletions', async () => {
      await expect(service.deleteImage('profiles/abc')).resolves.toBeUndefined();
      expect(mockedCloudinary.uploader.destroy).not.toHaveBeenCalled();
    });
  });

  describe('when credentials are present', () => {
    let service: CloudinaryService;

    beforeEach(() => {
      service = new CloudinaryService(createAppConfig('cloud', 'key', 'secret'));
    });

    it('configures the SDK once and uses the profiles sub-folder', async () => {
      expect(mockedCloudinary.config).toHaveBeenCalledTimes(1);
      expect(mockedCloudinary.config).toHaveBeenCalledWith({
        cloud_name: 'cloud',
        api_key: 'key',
        api_secret: 'secret',
        secure: true,
      });

      mockedCloudinary.uploader.upload_stream.mockImplementation(
        (options: Record<string, unknown>, callback: (error: unknown, result: unknown) => void) => {
          expect(options.folder).toBe('smart-thrift-store/profiles');
          expect(options.resource_type).toBe('image');
          callback(null, {
            secure_url: 'https://res.cloudinary.com/cloud/image/upload/v1/avatar.png',
            public_id: 'smart-thrift-store/profiles/user-1',
          });
          return { end: jest.fn() };
        },
      );

      await expect(service.uploadProfileImage(Buffer.from('bytes'), 'user-1')).resolves.toEqual({
        url: 'https://res.cloudinary.com/cloud/image/upload/v1/avatar.png',
        publicId: 'smart-thrift-store/profiles/user-1',
      });
    });

    it('maps provider failures to 502 without leaking the payload', async () => {
      mockedCloudinary.uploader.upload_stream.mockImplementation(
        (_options: unknown, callback: (error: unknown, result: unknown) => void) => {
          callback({ message: 'Invalid Signature. api_secret=super-secret' }, null);
          return { end: jest.fn() };
        },
      );

      const error = await service
        .uploadProfileImage(Buffer.from('bytes'), 'user-1')
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).code).toBe('UPLOAD_FAILED');
      expect((error as AppException).getStatus()).toBe(502);
      expect((error as AppException).message).not.toContain('super-secret');
    });

    it('never fails the request when deleting a superseded asset fails', async () => {
      mockedCloudinary.uploader.destroy.mockRejectedValue(new Error('network down'));

      await expect(service.deleteImage('profiles/old')).resolves.toBeUndefined();
      expect(mockedCloudinary.uploader.destroy).toHaveBeenCalledWith('profiles/old', {
        resource_type: 'image',
        invalidate: true,
      });
    });
  });
});
