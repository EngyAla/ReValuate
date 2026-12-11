import { Module } from '@nestjs/common';

import { EvaluationsController } from './evaluations.controller';
import { EvaluationsService } from './evaluations.service';
import { MachineLearningService } from './machine-learning.service';
import { PredictionsController } from './predictions.controller';
import { PredictionsService } from './predictions.service';
import { ProductsModule } from '../products/products.module';

/**
 * The ML boundary: prediction endpoints, saved evaluations and the single
 * client for the external inference service. `ProductsService` is imported (not
 * re-implemented) so the 404/403 ownership rules stay in one place.
 */
@Module({
  imports: [ProductsModule],
  controllers: [PredictionsController, EvaluationsController],
  providers: [MachineLearningService, PredictionsService, EvaluationsService],
  exports: [MachineLearningService],
})
export class MachineLearningModule {}
