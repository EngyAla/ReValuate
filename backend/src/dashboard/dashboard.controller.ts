import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';

const SUMMARY_EXAMPLE = {
  totals: {
    products: 12,
    evaluatedProducts: 9,
    usagePredictions: 5,
    exportPredictions: 2,
    recyclePredictions: 2,
  },
  usageBreakdown: [
    { usage: 'REUSE', label: 'Reuse', count: 5 },
    { usage: 'EXPORT', label: 'Export', count: 2 },
    { usage: 'RECYCLE', label: 'Recycle', count: 2 },
  ],
  priceBreakdown: [
    { priceCategory: 'UNDER_50', label: 'Less than 50', count: 3 },
    { priceCategory: 'FROM_50_TO_100', label: '50–100', count: 4 },
    { priceCategory: 'FROM_100_TO_150', label: '100–150', count: 2 },
  ],
  recentProducts: [
    { id: '3f1b6c1e-6f2f-4a4e-9d0e-1f2a3b4c5d6e', name: 'Vintage denim jacket', createdAt: '2026-12-07T08:40:00.000Z' },
  ],
  recentEvaluations: [
    {
      id: 'd8f2c6a4-2c1b-4f4e-8b6a-52e0c8e1a7f3',
      productName: 'Vintage denim jacket',
      usage: 'REUSE',
      usageLabel: 'Reuse',
      evaluatedAt: '2026-12-07T09:32:00.000Z',
    },
  ],
};

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Dashboard summary for the signed-in member',
    description:
      'SCR-05 in one call. Every figure is scoped to the caller; the id is read from the access token, never ' +
      'from the query string. Both breakdowns always return all three vocabulary values, including zero counts, ' +
      'so the charts can render empty bars. `totals.evaluatedProducts` always equals the sum of either breakdown.',
  })
  @ApiOkResponse({ description: 'KPIs, both breakdowns and the three newest products/evaluations', schema: { example: { data: SUMMARY_EXAMPLE } } })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  summary(@CurrentUser('id') userId: string) {
    return this.dashboardService.summary(userId);
  }
}
