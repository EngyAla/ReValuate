import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

import { AppException } from '../exceptions/app.exception';
import { JwtAuthGuard } from './jwt-auth.guard';

interface Harness {
  guard: JwtAuthGuard;
  context: ExecutionContext;
  request: { headers: { authorization?: string }; user?: unknown };
  verifyAsync: jest.Mock;
  isPublic: jest.Mock;
}

const createHarness = (authorization?: string): Harness => {
  const request: Harness['request'] = { headers: { authorization } };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => () => undefined,
    getClass: () => class TestController {},
  } as unknown as ExecutionContext;

  const verifyAsync = jest.fn();
  const isPublic = jest.fn().mockReturnValue(false);

  const guard = new JwtAuthGuard(
    { verifyAsync } as unknown as JwtService,
    { getAllAndOverride: isPublic } as unknown as Reflector,
  );

  return { guard, context, request, verifyAsync, isPublic };
};

const expectUnauthenticated = async (promise: Promise<boolean>): Promise<void> => {
  await expect(promise).rejects.toBeInstanceOf(AppException);
  await promise.catch((error: AppException) => {
    expect(error.getStatus()).toBe(401);
    expect(error.code).toBe('UNAUTHENTICATED');
  });
};

describe('JwtAuthGuard', () => {
  it('lets public routes through without a token', async () => {
    const harness = createHarness();
    harness.isPublic.mockReturnValue(true);

    await expect(harness.guard.canActivate(harness.context)).resolves.toBe(true);
    expect(harness.verifyAsync).not.toHaveBeenCalled();
  });

  it('rejects a missing or malformed Authorization header', async () => {
    await expectUnauthenticated(createHarness().guard.canActivate(createHarness().context));

    const basic = createHarness('Basic abc');
    await expectUnauthenticated(basic.guard.canActivate(basic.context));

    const empty = createHarness('Bearer ');
    await expectUnauthenticated(empty.guard.canActivate(empty.context));
  });

  it('rejects a token that does not verify', async () => {
    const harness = createHarness('Bearer not-a-real-token');
    harness.verifyAsync.mockRejectedValue(new Error('invalid signature'));

    await expectUnauthenticated(harness.guard.canActivate(harness.context));
  });

  it('rejects a verified token whose payload lacks identity claims', async () => {
    const harness = createHarness('Bearer valid-but-empty');
    harness.verifyAsync.mockResolvedValue({});

    await expectUnauthenticated(harness.guard.canActivate(harness.context));
  });

  it('attaches the principal for a valid token', async () => {
    const harness = createHarness('Bearer valid-token');
    harness.verifyAsync.mockResolvedValue({ sub: 'user-1', email: 'nour@example.com' });

    await expect(harness.guard.canActivate(harness.context)).resolves.toBe(true);
    expect(harness.request.user).toEqual({ id: 'user-1', email: 'nour@example.com' });
  });
});
