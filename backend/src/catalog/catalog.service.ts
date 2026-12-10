import { Injectable } from '@nestjs/common';

import { buildCatalogOptions, CatalogOptions } from './catalog.constants';

/**
 * The vocabulary is static data compiled into the application, so there is no
 * database round-trip and no cache to invalidate. The controller marks the
 * response cacheable; the service stays a plain accessor.
 */
@Injectable()
export class CatalogService {
  getOptions(): CatalogOptions {
    return buildCatalogOptions();
  }
}
