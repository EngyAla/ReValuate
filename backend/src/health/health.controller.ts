import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
// import { SkipThrottle } from '@nestjs/throttler';

import { ErrorCode } from '../common/constants/error-codes';
import { Public } from '../common/decorators/public.decorator';
import { AppException } from '../common/exceptions/app.exception';
import { PrismaService } from '../prisma/prisma.service';

interface HealthResponse {
  status: 'ok';
  database: 'up';
  uptimeSeconds: number;
  timestamp: string;
}


@ApiTags('health')
@Controller('health')
// @SkipThrottle()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Service and database health' })
  @ApiResponse({
    status: 200,
    description: 'Service and database are reachable',
    schema: {
      example: {
        data: {
          status: 'ok',
          database: 'up',
          uptimeSeconds: 42,
          timestamp: '2026-02-14T09:31:00.000Z',
        },
      },
    },
  })
  @ApiResponse({ status: 503, description: 'Database is unreachable' })
  async check(): Promise<HealthResponse> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new AppException(
        ErrorCode.SERVICE_UNAVAILABLE,
        'The service is temporarily unavailable.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    return {
      status: 'ok',
      database: 'up',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
