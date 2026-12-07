import { BadRequestException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, plainToInstance } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import {
  HOLE_LEVELS,
  PRODUCT_BRANDS,
  PRODUCT_CATEGORIES,
  PRODUCT_COLORS,
  PRODUCT_CUTS,
  PRODUCT_MATERIALS,
  PRODUCT_PATTERNS,
  PRODUCT_SEASONS,
  PRODUCT_SIZES,
  PRODUCT_TRENDS,
  PRODUCT_TYPES,
  SMELL_LEVELS,
  STAIN_LEVELS,
  VOCABULARY_MESSAGE,
} from '../../catalog/catalog.constants';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * A realistic payload, reused by Swagger, the Postman collection and the tests.
 * Values are taken from the published vocabularies, so this example is accepted
 * by the models as-is.
 */
export const PRODUCT_INPUT_EXAMPLE = {
  name: 'Vintage denim jacket',
  category: 'Ladies',
  brand: 'H&M',
  type: 'Jacket',
  size: 'M',
  season: 'All',
  material: '100% Cotton',
  colors: ['Black', 'White'],
  cut: ['Regular', 'C-Collar'],
  pattern: 'No Pattern',
  trend: 'Denim',
  styleHoles: false,
  condition: 4,
  stains: 'No Stains',
  smell: 'No Smell',
  pilling: 5,
  holes: 'No Holes',
} as const;

/**
 * The 17 values written to `products`: the listing name plus the 16 model
 * inputs. Everything the AI needs is here, so the model layer never has to
 * reach back into the HTTP DTOs.
 */
export class ProductInputDto {
  @ApiProperty({
    example: PRODUCT_INPUT_EXAMPLE.name,
    minLength: 2,
    maxLength: 120,
    description: 'Listing title. Shown on the card only - never sent to the models.',
  })
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.category })
  @IsIn([...PRODUCT_CATEGORIES], { message: `category ${VOCABULARY_MESSAGE}` })
  category!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.brand })
  @IsIn([...PRODUCT_BRANDS], { message: `brand ${VOCABULARY_MESSAGE}` })
  brand!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.type })
  @IsIn([...PRODUCT_TYPES], { message: `type ${VOCABULARY_MESSAGE}` })
  type!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.size })
  @IsIn([...PRODUCT_SIZES], { message: `size ${VOCABULARY_MESSAGE}` })
  size!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.season })
  @IsIn([...PRODUCT_SEASONS], { message: `season ${VOCABULARY_MESSAGE}` })
  season!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.material })
  @IsIn([...PRODUCT_MATERIALS], { message: `material ${VOCABULARY_MESSAGE}` })
  material!: string;

  @ApiProperty({
    type: [String],
    example: PRODUCT_INPUT_EXAMPLE.colors,
    description: 'One or more colour labels. Always an array, never a comma separated string.',
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'colors must contain at least one colour' })
  @ArrayUnique({ message: 'colors must not contain duplicates' })
  @IsIn([...PRODUCT_COLORS], { each: true, message: `colors ${VOCABULARY_MESSAGE}` })
  colors!: string[];

  @ApiProperty({
    type: [String],
    example: PRODUCT_INPUT_EXAMPLE.cut,
    description: 'One or more cut labels. A single cut is still sent as an array of one.',
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'cut must contain at least one cut' })
  @ArrayUnique({ message: 'cut must not contain duplicates' })
  @IsIn([...PRODUCT_CUTS], { each: true, message: `cut ${VOCABULARY_MESSAGE}` })
  cut!: string[];

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.pattern })
  @IsIn([...PRODUCT_PATTERNS], { message: `pattern ${VOCABULARY_MESSAGE}` })
  pattern!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.trend })
  @IsIn([...PRODUCT_TRENDS], { message: `trend ${VOCABULARY_MESSAGE}` })
  trend!: string;

  @ApiProperty({
    example: PRODUCT_INPUT_EXAMPLE.styleHoles,
    type: Boolean,
    description: 'Intentional decorative holes. The UI renders Yes/No; the model expects a boolean.',
  })
  @IsBoolean({ message: 'styleHoles must be true or false' })
  styleHoles!: boolean;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.condition, minimum: 1, maximum: 5, type: Number })
  @IsInt({ message: 'condition must be an integer between 1 and 5' })
  @Min(1, { message: 'condition must be between 1 and 5' })
  @Max(5, { message: 'condition must be between 1 and 5' })
  condition!: number;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.stains })
  @IsIn([...STAIN_LEVELS], { message: `stains ${VOCABULARY_MESSAGE}` })
  stains!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.smell })
  @IsIn([...SMELL_LEVELS], { message: `smell ${VOCABULARY_MESSAGE}` })
  smell!: string;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.pilling, minimum: 1, maximum: 5, type: Number })
  @IsInt({ message: 'pilling must be an integer between 1 and 5' })
  @Min(1, { message: 'pilling must be between 1 and 5' })
  @Max(5, { message: 'pilling must be between 1 and 5' })
  pilling!: number;

  @ApiProperty({ example: PRODUCT_INPUT_EXAMPLE.holes })
  @IsIn([...HOLE_LEVELS], { message: `holes ${VOCABULARY_MESSAGE}` })
  holes!: string;
}

const parsePayload = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new BadRequestException('payload must be a valid JSON object.');
  }

  // The instance has to be built here: `@Transform` runs after `@Type`, so
  // returning a plain object would leave the nested validators without class
  // metadata and every attribute would be reported as unknown.
  return plainToInstance(ProductInputDto, parsed);
};

/**
 * The multipart body of `POST /products`. A browser form cannot express nested
 * arrays cleanly, so the screen sends one JSON part (`payload`) plus the photos
 * (`images`). `forbidNonWhitelisted` still rejects unknown keys inside the
 * payload, so `ownerId` cannot be injected.
 */
export class CreateProductDto {
  @ApiProperty({
    type: 'string',
    format: 'json',
    description: 'JSON encoded ProductInputDto.',
    example: JSON.stringify(PRODUCT_INPUT_EXAMPLE),
  })
  @Transform(parsePayload)
  @ValidateNested()
  payload!: ProductInputDto;
}
