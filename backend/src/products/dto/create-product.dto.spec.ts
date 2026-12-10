import { plainToInstance } from 'class-transformer';
import { ValidationError, validate } from 'class-validator';

import { PRODUCT_INPUT_EXAMPLE, ProductInputDto } from './create-product.dto';

/**
 * The DTO is the only place where the 16 inputs are validated, so these tests
 * exercise it exactly the way `ValidationPipe` does.
 */
const errorsFor = async (payload: Record<string, unknown>): Promise<ValidationError[]> => {
  const instance = plainToInstance(ProductInputDto, payload);
  return validate(instance, { whitelist: true, forbidNonWhitelisted: true });
};

const fieldsInError = (errors: ValidationError[]): string[] => errors.map((error) => error.property);

const validPayload = (): Record<string, unknown> => ({ ...PRODUCT_INPUT_EXAMPLE });

describe('ProductInputDto', () => {
  it('accepts the documented example payload', async () => {
    await expect(errorsFor(validPayload())).resolves.toHaveLength(0);
  });

  it('trims the listing name', async () => {
    const instance = plainToInstance(ProductInputDto, {
      ...validPayload(),
      name: '  Vintage denim jacket  ',
    });

    expect(instance.name).toBe('Vintage denim jacket');
  });

  it.each([
    'name',
    'category',
    'brand',
    'type',
    'size',
    'season',
    'material',
    'colors',
    'cut',
    'pattern',
    'trend',
    'styleHoles',
    'condition',
    'stains',
    'smell',
    'pilling',
    'holes',
  ])('rejects a payload without %s', async (field) => {
    const payload = validPayload();
    delete payload[field];

    expect(fieldsInError(await errorsFor(payload))).toContain(field);
  });

  it('rejects values that are not in the dataset', async () => {
    await expect(errorsFor({ ...validPayload(), brand: 'Aliens' })).resolves.toHaveLength(1);
    await expect(errorsFor({ ...validPayload(), category: 'Robots' })).resolves.toHaveLength(1);
    await expect(errorsFor({ ...validPayload(), size: 'M/L' })).resolves.toHaveLength(1);
    await expect(errorsFor({ ...validPayload(), stains: 'Slight' })).resolves.toHaveLength(1);
  });

  it('accepts the exact dataset spelling, including C-Collar', async () => {
    await expect(
      errorsFor({ ...validPayload(), cut: ['C-Collar'], brand: "Levi'S" }),
    ).resolves.toHaveLength(0);
  });

  it('rejects a comma separated colours string', async () => {
    expect(fieldsInError(await errorsFor({ ...validPayload(), colors: 'Black,White' }))).toContain(
      'colors',
    );
  });

  it('rejects a single cut that is not wrapped in an array', async () => {
    expect(fieldsInError(await errorsFor({ ...validPayload(), cut: 'Regular' }))).toContain('cut');
  });

  it('rejects empty or duplicated multi-select values', async () => {
    expect(fieldsInError(await errorsFor({ ...validPayload(), colors: [] }))).toContain('colors');
    expect(
      fieldsInError(await errorsFor({ ...validPayload(), cut: ['Regular', 'Regular'] })),
    ).toContain('cut');
    expect(fieldsInError(await errorsFor({ ...validPayload(), colors: ['Black', 'Neon'] }))).toContain(
      'colors',
    );
  });

  it('rejects styleHoles unless it is a real boolean', async () => {
    expect(
      fieldsInError(await errorsFor({ ...validPayload(), styleHoles: 'false' })),
    ).toContain('styleHoles');
    expect(
      fieldsInError(await errorsFor({ ...validPayload(), styleHoles: 0 })),
    ).toContain('styleHoles');
  });

  it('rejects condition and pilling outside 1..5 or as strings', async () => {
    for (const value of [0, 6, -1, 3.5, '4', null]) {
      expect(fieldsInError(await errorsFor({ ...validPayload(), condition: value }))).toContain(
        'condition',
      );
      expect(fieldsInError(await errorsFor({ ...validPayload(), pilling: value }))).toContain(
        'pilling',
      );
    }
  });

  it('rejects fields the client must not set', async () => {
    const errors = await errorsFor({
      ...validPayload(),
      ownerId: '99999999-9999-4999-8999-999999999999',
    });

    expect(fieldsInError(errors)).toContain('ownerId');
  });

  it('rejects an unknown dropdown value even when it looks plausible', async () => {
    await expect(errorsFor({ ...validPayload(), pattern: 'Plaid' })).resolves.toHaveLength(1);
    await expect(errorsFor({ ...validPayload(), trend: 'Y2K' })).resolves.toHaveLength(1);
  });
});
