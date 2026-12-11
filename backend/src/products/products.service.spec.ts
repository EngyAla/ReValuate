import { PRODUCT_INPUT_EXAMPLE } from './dto/create-product.dto';
import type { ProductInputDto } from './dto/create-product.dto';
import type { UploadedFile } from '../common/types/http';
import { AppException } from '../common/exceptions/app.exception';
import { ProductsService } from './products.service';

const pngBytes = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 0x00),
]);

const photo = (name = 'cover.png'): UploadedFile => ({
  fieldname: 'images',
  originalname: name,
  mimetype: 'image/png',
  size: pngBytes.length,
  buffer: pngBytes,
});

const input = { ...PRODUCT_INPUT_EXAMPLE } as unknown as ProductInputDto;

const storedProduct = {
  id: '11111111-1111-4111-8111-111111111111',
  ownerId: '22222222-2222-4222-8222-222222222222',
  name: PRODUCT_INPUT_EXAMPLE.name,
  category: PRODUCT_INPUT_EXAMPLE.category,
  brand: PRODUCT_INPUT_EXAMPLE.brand,
  type: PRODUCT_INPUT_EXAMPLE.type,
  size: PRODUCT_INPUT_EXAMPLE.size,
  season: PRODUCT_INPUT_EXAMPLE.season,
  material: PRODUCT_INPUT_EXAMPLE.material,
  colors: [...PRODUCT_INPUT_EXAMPLE.colors],
  cut: [...PRODUCT_INPUT_EXAMPLE.cut],
  pattern: PRODUCT_INPUT_EXAMPLE.pattern,
  trend: PRODUCT_INPUT_EXAMPLE.trend,
  styleHoles: PRODUCT_INPUT_EXAMPLE.styleHoles,
  condition: PRODUCT_INPUT_EXAMPLE.condition,
  stains: PRODUCT_INPUT_EXAMPLE.stains,
  smell: PRODUCT_INPUT_EXAMPLE.smell,
  pilling: PRODUCT_INPUT_EXAMPLE.pilling,
  holes: PRODUCT_INPUT_EXAMPLE.holes,
  createdAt: new Date('2026-12-07T08:40:00.000Z'),
  updatedAt: new Date('2026-12-07T08:40:00.000Z'),
  images: [
    {
      id: 'img-1',
      productId: '11111111-1111-4111-8111-111111111111',
      url: 'https://cdn.test/cover.png',
      publicId: 'products/cover',
      mimeType: 'image/png',
      sizeBytes: pngBytes.length,
      sortOrder: 0,
      createdAt: new Date('2026-12-07T08:40:00.000Z'),
    },
  ],
  evaluation: null,
  owner: {
    id: '22222222-2222-4222-8222-222222222222',
    fullName: 'Nour Ahmed',
    profileImageUrl: null,
    city: 'Cairo',
  },
};

/**
 * These cases are about failure handling, where an HTTP test would have to
 * break the storage provider in an unnatural way: the product row must never
 * be created when the photo could not be stored.
 */
describe('ProductsService', () => {
  const createService = () => {
    const prisma = {
      product: {
        create: jest.fn(),
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
    };
    const cloudinary = {
      uploadProductImage: jest.fn(),
      deleteImage: jest.fn(async () => undefined),
    };
    const service = new ProductsService(prisma as never, cloudinary as never);
    return { service, prisma, cloudinary };
  };

  it('reports missing storage instead of creating an image-less product', async () => {
    const { service, prisma, cloudinary } = createService();
    cloudinary.uploadProductImage.mockRejectedValue(
      new AppException('IMAGE_STORAGE_NOT_CONFIGURED', 'not configured', 503),
    );

    const failure = await service.create('owner-1', input, [photo()]).catch((error) => error);

    expect(failure).toBeInstanceOf(AppException);
    expect(failure.code).toBe('IMAGE_STORAGE_NOT_CONFIGURED');
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('cleans up the assets that were uploaded before a later one failed', async () => {
    const { service, prisma, cloudinary } = createService();
    cloudinary.uploadProductImage
      .mockResolvedValueOnce({ url: 'https://cdn.test/1.png', publicId: 'products/1' })
      .mockRejectedValueOnce(new AppException('UPLOAD_FAILED', 'failed', 502));

    const failure = await service
      .create('owner-1', input, [photo('1.png'), photo('2.png')])
      .catch((error) => error);

    expect(failure.code).toBe('UPLOAD_FAILED');
    expect(cloudinary.deleteImage).toHaveBeenCalledWith('products/1');
    expect(cloudinary.deleteImage).toHaveBeenCalledTimes(1);
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('enforces the photo business limits before any upload', async () => {
    const { service, cloudinary } = createService();

    await expect(service.create('owner-1', input, [])).rejects.toMatchObject({
      code: 'PRODUCT_IMAGE_REQUIRED',
    });
    await expect(
      service.create(
        'owner-1',
        input,
        Array.from({ length: 7 }, (_, index) => photo(`${index}.png`)),
      ),
    ).rejects.toMatchObject({ code: 'IMAGE_LIMIT_REACHED' });

    expect(cloudinary.uploadProductImage).not.toHaveBeenCalled();
  });

  it('rejects bytes that are not a supported image', async () => {
    const { service, cloudinary } = createService();

    await expect(
      service.create('owner-1', input, [
        { ...photo(), buffer: Buffer.from('just some text, definitely not an image') },
      ]),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED_MEDIA_TYPE' });

    expect(cloudinary.uploadProductImage).not.toHaveBeenCalled();
  });

  it('returns the created product with a cover image', async () => {
    const { service, prisma, cloudinary } = createService();
    cloudinary.uploadProductImage.mockResolvedValue({
      url: 'https://cdn.test/cover.png',
      publicId: 'products/cover',
    });
    prisma.product.create.mockResolvedValue(storedProduct);

    const created = await service.create(storedProduct.ownerId, input, [photo()]);

    expect(created.coverImageUrl).toBe('https://cdn.test/cover.png');
    expect(created.images).toHaveLength(1);
    expect(prisma.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ownerId: storedProduct.ownerId,
          colors: ['Black', 'White'],
          cut: ['Regular', 'C-Collar'],
          styleHoles: false,
        }),
      }),
    );
  });

  it('deletes every stored asset when the product is removed', async () => {
    const { service, prisma, cloudinary } = createService();
    prisma.product.findUnique.mockResolvedValue(storedProduct);
    prisma.product.delete.mockResolvedValue(storedProduct);
    cloudinary.deleteImage.mockRejectedValueOnce(new Error('cloudinary down'));

    await expect(service.remove(storedProduct.id, storedProduct.ownerId)).resolves.toBeUndefined();

    expect(cloudinary.deleteImage).toHaveBeenCalledWith('products/cover');
  });

  it('refuses to touch a product owned by somebody else', async () => {
    const { service, prisma } = createService();
    prisma.product.findUnique.mockResolvedValue(storedProduct);

    await expect(service.remove(storedProduct.id, 'another-user')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    expect(prisma.product.delete).not.toHaveBeenCalled();
  });
});
