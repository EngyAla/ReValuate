import { Module } from '@nestjs/common';

import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

/**
 * Read-only aggregation over the caller's products and evaluations. It owns no
 * tables and has no repository of its own: every figure comes from the existing
 * `products` and `evaluations` rows.
 */
@Module({
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
