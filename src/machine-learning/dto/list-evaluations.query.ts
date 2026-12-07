import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import {
  CIRCULAR_USAGES,
  PRICE_CATEGORIES,
  VOCABULARY_MESSAGE,
} from '../../catalog/catalog.constants';
import {
  toCsvList,
  toOptionalNumber,
  toTrimmedString,
} from '../../common/utils/query.util';

export const EVALUATION_SORTS = ['evaluated_desc', 'evaluated_asc'] as const;
export type EvaluationSort = (typeof EVALUATION_SORTS)[number];

export const EVALUATION_PAGE_SIZE = 10;
export const EVALUATION_MAX_PAGE_SIZE = 24;

const PRICE_CATEGORY_VALUES = PRICE_CATEGORIES.map((option) => option.value);
const USAGE_VALUES = CIRCULAR_USAGES.map((option) => option.value);

/**
 * Filters for the Prediction History screen. "All" is expressed by omitting
 * the parameter, never by sending the word `All`.
 */
export class ListEvaluationsQueryDto {
  @ApiPropertyOptional({ example: 'jacket', description: 'Matches the product name.' })
  @IsOptional()
  @Transform(toTrimmedString)
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ type: [String], example: ['FROM_50_TO_100'] })
  @IsOptional()
  @Transform(toCsvList)
  @IsArray()
  @IsIn(PRICE_CATEGORY_VALUES, { each: true, message: `priceCategory ${VOCABULARY_MESSAGE}` })
  priceCategory?: string[];

  @ApiPropertyOptional({ type: [String], example: ['REUSE'], description: 'Circular pathway.' })
  @IsOptional()
  @Transform(toCsvList)
  @IsArray()
  @IsIn(USAGE_VALUES, { each: true, message: `usage ${VOCABULARY_MESSAGE}` })
  usage?: string[];

  @ApiPropertyOptional({ enum: EVALUATION_SORTS, default: 'evaluated_desc' })
  @IsOptional()
  @IsIn([...EVALUATION_SORTS], {
    message: `sort must be one of: ${EVALUATION_SORTS.join(', ')}`,
  })
  sort?: EvaluationSort;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt({ message: 'page must be a positive integer' })
  @Min(1, { message: 'page must be a positive integer' })
  page?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: EVALUATION_MAX_PAGE_SIZE,
    default: EVALUATION_PAGE_SIZE,
  })
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt({ message: 'pageSize must be a positive integer' })
  @Min(1, { message: 'pageSize must be a positive integer' })
  @Max(EVALUATION_MAX_PAGE_SIZE, {
    message: `pageSize must not exceed ${EVALUATION_MAX_PAGE_SIZE}`,
  })
  pageSize?: number;
}
