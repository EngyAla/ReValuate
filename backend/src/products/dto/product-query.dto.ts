import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import {
  PRODUCT_BRANDS,
  PRODUCT_CATEGORIES,
  PRODUCT_SIZES,
  PRODUCT_TYPES,
  RATING_SCALE,
  VOCABULARY_MESSAGE,
} from '../../catalog/catalog.constants';
import {
  toCsvList,
  toCsvNumberList,
  toOptionalNumber,
  toTrimmedString,
} from '../../common/utils/query.util';

export const PRODUCT_SORTS = ['recommended', 'newest'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 24;

/** Catalog filters. `q` searches name, brand, type and material. */
export class ListProductsQueryDto {
  @ApiPropertyOptional({ example: 'denim', description: 'Free text over name, brand, type and material.' })
  @IsOptional()
  @Transform(toTrimmedString)
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ type: [String], example: ['Ladies'] })
  @IsOptional()
  @Transform(toCsvList)
  @IsArray()
  @IsIn([...PRODUCT_CATEGORIES], { each: true, message: `category ${VOCABULARY_MESSAGE}` })
  category?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Jacket', 'Blazer'] })
  @IsOptional()
  @Transform(toCsvList)
  @IsArray()
  @IsIn([...PRODUCT_TYPES], { each: true, message: `type ${VOCABULARY_MESSAGE}` })
  type?: string[];

  @ApiPropertyOptional({ type: [String], example: ['M', 'L'] })
  @IsOptional()
  @Transform(toCsvList)
  @IsArray()
  @IsIn([...PRODUCT_SIZES], { each: true, message: `size ${VOCABULARY_MESSAGE}` })
  size?: string[];

  @ApiPropertyOptional({ type: [String], example: ['H&M'] })
  @IsOptional()
  @Transform(toCsvList)
  @IsArray()
  @IsIn([...PRODUCT_BRANDS], { each: true, message: `brand ${VOCABULARY_MESSAGE}` })
  brand?: string[];

  @ApiPropertyOptional({ type: [Number], example: [4, 5], description: '1..5, higher is better.' })
  @IsOptional()
  @Transform(toCsvNumberList)
  @IsArray()
  @IsInt({ each: true, message: 'condition must be an integer between 1 and 5' })
  @IsIn([...RATING_SCALE], { each: true, message: 'condition must be an integer between 1 and 5' })
  condition?: number[];

  @ApiPropertyOptional({ enum: PRODUCT_SORTS, default: 'recommended' })
  @IsOptional()
  @IsIn([...PRODUCT_SORTS], { message: `sort must be one of: ${PRODUCT_SORTS.join(', ')}` })
  sort?: ProductSort;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt({ message: 'page must be a positive integer' })
  @Min(1, { message: 'page must be a positive integer' })
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PAGE_SIZE })
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt({ message: 'pageSize must be an integer between 1 and 24' })
  @Min(1, { message: 'pageSize must be an integer between 1 and 24' })
  @Max(MAX_PAGE_SIZE, { message: 'pageSize must be an integer between 1 and 24' })
  pageSize?: number;
}

export class MyProductsQueryDto {
  @ApiPropertyOptional({ example: 'jacket' })
  @IsOptional()
  @Transform(toTrimmedString)
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: PRODUCT_SORTS, default: 'newest' })
  @IsOptional()
  @IsIn([...PRODUCT_SORTS], { message: `sort must be one of: ${PRODUCT_SORTS.join(', ')}` })
  sort?: ProductSort;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt({ message: 'page must be a positive integer' })
  @Min(1, { message: 'page must be a positive integer' })
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PAGE_SIZE })
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt({ message: 'pageSize must be an integer between 1 and 24' })
  @Min(1, { message: 'pageSize must be an integer between 1 and 24' })
  @Max(MAX_PAGE_SIZE, { message: 'pageSize must be an integer between 1 and 24' })
  pageSize?: number;
}
