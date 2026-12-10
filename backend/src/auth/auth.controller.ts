import { HttpStatus, Post, Body, Controller, HttpCode } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
// import { Throttle } from '@nestjs/throttler';

import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
// import { AUTH_THROTTLE } from './auth.throttle';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

const AUTH_SUCCESS_EXAMPLE = {
  data: {
    user: {
      id: '0f8c5f4a-6a1c-4f2e-9c4b-2d1f0a9b8c7d',
      fullName: 'Nour Ahmed',
      email: 'nour@example.com',
      city: null,
      country: 'Egypt',
      profileImageUrl: null,
      createdAt: '2026-02-14T09:31:00.000Z',
    },
    accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…',
    refreshToken: '9f1c0b6d…',
    expiresIn: 900,
  },
};

/** Register returns the member only: the caller signs in to obtain a session. */
const REGISTER_SUCCESS_EXAMPLE = {
  data: {
    user: AUTH_SUCCESS_EXAMPLE.data.user,
  },
};

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  // @Throttle({ default: AUTH_THROTTLE.register })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an account' })
  @ApiCreatedResponse({ description: 'Account created', schema: { example: REGISTER_SUCCESS_EXAMPLE } })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED - weak password, mismatch or invalid email' })
  @ApiConflictResponse({ description: 'EMAIL_ALREADY_REGISTERED' })
  @ApiTooManyRequestsResponse({ description: 'RATE_LIMITED' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  // @Throttle({ default: AUTH_THROTTLE.login })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange credentials for an access and refresh token' })
  @ApiOkResponse({ description: 'Signed in', schema: { example: AUTH_SUCCESS_EXAMPLE } })
  @ApiUnauthorizedResponse({ description: 'INVALID_CREDENTIALS (identical for unknown email and wrong password)' })
  @ApiTooManyRequestsResponse({ description: 'RATE_LIMITED' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  // @Throttle({ default: AUTH_THROTTLE.refresh })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Exchange the refresh session for a new access token',
    description:
      'The refresh token is the session handle and is returned unchanged, so repeated or concurrent refreshes are safe and every copy a client holds keeps working. It stops working only after logout, a password reset, or its 7/30-day expiry.',
  })
  @ApiOkResponse({ description: 'New access token for the same session', schema: { example: AUTH_SUCCESS_EXAMPLE } })
  @ApiUnauthorizedResponse({
    description: 'INVALID_REFRESH_TOKEN (unknown, expired, or revoked by logout/password reset)',
  })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Public()
  // @Throttle({ default: AUTH_THROTTLE.refresh })
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke the refresh session (idempotent)' })
  @ApiOkResponse({
    description: 'Session revoked',
    schema: { example: { data: { message: 'Logged out successfully.' } } },
  })
  async logout(@Body() dto: RefreshTokenDto) {
    await this.authService.logout(dto.refreshToken);
    return { message: 'Logged out successfully.' };
  }

  @Public()
  // @Throttle({ default: AUTH_THROTTLE.forgotPassword })
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Request a password reset link',
    description: 'Always answers with the same message, whether or not the email is registered.',
  })
  @ApiOkResponse({
    description: 'Accepted',
    schema: {
      example: {
        data: { message: 'If an account exists for this email, a reset link has been sent.' },
      },
    },
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const message = await this.authService.requestPasswordReset(dto);
    return { message };
  }

  @Public()
  // @Throttle({ default: AUTH_THROTTLE.forgotPassword })
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Consume a reset token and set a new password',
    description: 'Revokes every refresh session of the account.',
  })
  @ApiNoContentResponse({ description: 'Password updated' })
  @ApiBadRequestResponse({ description: 'RESET_TOKEN_INVALID or VALIDATION_FAILED' })
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    await this.authService.resetPassword(dto);
  }
}
