import { detectImageMimeType } from './image-signature.util';

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2]);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const webp = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x24, 0, 0, 0]),
  Buffer.from('WEBP', 'ascii'),
  Buffer.from([0x56, 0x50, 0x38, 0x20]),
]);

describe('detectImageMimeType', () => {
  it('recognises PNG, JPEG and WebP by their magic bytes', () => {
    expect(detectImageMimeType(png)).toBe('image/png');
    expect(detectImageMimeType(jpeg)).toBe('image/jpeg');
    expect(detectImageMimeType(webp)).toBe('image/webp');
  });

  it('rejects files that only claim to be images', () => {
    const gif = Buffer.from('GIF89a----------------', 'ascii');
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'utf8');
    const text = Buffer.from('this is not an image at all', 'utf8');

    expect(detectImageMimeType(gif)).toBeNull();
    expect(detectImageMimeType(svg)).toBeNull();
    expect(detectImageMimeType(text)).toBeNull();
  });

  it('rejects buffers that are too short to inspect', () => {
    expect(detectImageMimeType(Buffer.from([0xff, 0xd8]))).toBeNull();
    expect(detectImageMimeType(Buffer.alloc(0))).toBeNull();
  });
});
