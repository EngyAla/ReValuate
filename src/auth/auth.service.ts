import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import { normalizeEmail } from '../common/utils/email.util';
import { isRecordNotFoundError, isUniqueConstraintError } from '../common/utils/prisma-error.util';
import {
  generateOpaqueToken,
  hashToken,
  parseDurationToSeconds,
} from '../common/utils/token.util';
import type { AppConfig } from '../config/configuration';
import { APP_CONFIG } from '../config/config.module';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUserPayload, toAuthUser } from '../users/user.mapper';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResult {
  user: AuthUserPayload;
}

const FORGOT_PASSWORD_MESSAGE =
  'If an account exists for this email, a reset link has been sent.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;
  private readonly rememberMeTtlDays: number;
  private readonly bcryptRounds: number;
  private readonly resetTtlMinutes: number;
  private readonly resetUrl: string;
  private readonly isProduction: boolean;

  private readonly dummyPasswordHash: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @Inject(APP_CONFIG) config: AppConfig,
    private readonly mailService: MailService,
  ) {
    const auth = config.auth;

    this.accessTtlSeconds = parseDurationToSeconds(auth.accessExpiresIn, 900);
    this.refreshTtlDays = auth.refreshTtlDays;
    this.rememberMeTtlDays = auth.rememberMeTtlDays;
    this.bcryptRounds = auth.bcryptRounds;
    this.resetTtlMinutes = auth.passwordResetTtlMinutes;
    this.resetUrl = auth.passwordResetUrl;
    this.isProduction = config.isProduction;
    this.dummyPasswordHash = bcrypt.hashSync('revaluate-timing-equaliser', this.bcryptRounds);
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = normalizeEmail(dto.email);

    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new AppException(
        ErrorCode.EMAIL_ALREADY_REGISTERED,
        'An account with this email already exists.',
        HttpStatus.CONFLICT,
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, this.bcryptRounds);

    try {
      const user = await this.prisma.user.create({
        data: { fullName: dto.fullName, email, passwordHash },
      });
      return { user: toAuthUser(user) };
    } catch (error) {
      // Two concurrent registrations can both pass the check above.
      if (isUniqueConstraintError(error, 'email')) {
        throw new AppException(
          ErrorCode.EMAIL_ALREADY_REGISTERED,
          'An account with this email already exists.',
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const email = normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({ where: { email } });

    const passwordHash = user?.passwordHash ?? this.dummyPasswordHash;
    const passwordMatches = await bcrypt.compare(dto.password, passwordHash);

    if (!user || !passwordMatches) {
      throw new AppException(
        ErrorCode.INVALID_CREDENTIALS,
        'Email or password is incorrect.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const tokens = await this.issueTokens(
      { id: user.id, email: user.email },
      dto.rememberMe ?? false,
    );
    return { user: toAuthUser(user), ...tokens };
  }

  /**
   * Exchanges a refresh token for a new access token.
   *
   * The refresh token is the handle of a session, not a one-time ticket: it
   * stays valid for its whole lifetime (7 days, or 30 with `rememberMe`) and is
   * returned unchanged. Refreshing therefore writes nothing, is idempotent and
   * is safe to repeat or run concurrently, so every copy of the token a client
   * holds keeps working until logout or a password reset revokes the session.
   */
  async refresh(refreshToken: string): Promise<AuthResult & IssuedTokens> {
    const tokenHash = hashToken(refreshToken);
    const session = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session) {
      // Nothing was ever issued with this value (or the row is gone). Only the
      // shape is logged: the token itself never reaches the log.
      this.logger.warn(`Refresh rejected: unknown token (length ${refreshToken.length}).`);
      throw this.invalidRefreshToken();
    }

    if (session.revokedAt) {
      // Ended by logout or a password reset. Rejecting one session never touches
      // the sessions of other devices.
      this.logger.warn(
        `Refresh rejected: session ${session.id} was revoked at ${session.revokedAt.toISOString()}.`,
      );
      throw this.invalidRefreshToken();
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      this.logger.warn(
        `Refresh rejected: session ${session.id} expired at ${session.expiresAt.toISOString()}.`,
      );
      throw this.invalidRefreshToken();
    }

    return {
      user: toAuthUser(session.user),
      accessToken: await this.signAccessToken(session.user),
      refreshToken,
      expiresIn: this.accessTtlSeconds,
    };
  }

  /**
   * Ends the session identified by the token. Scoped to that one session: other
   * devices stay signed in, and an unknown or already revoked token is a no-op,
   * so a repeated logout still answers 200.
   */
  async logout(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async requestPasswordReset(dto: ForgotPasswordDto): Promise<string> {
    // Configuration problems are identical for every caller, so surfacing them
    // as 503 leaks nothing. MailService would do the same, but checking here
    // keeps the early return for unknown emails honest.
    if (!this.mailService.isConfigured && this.isProduction) {
      throw new AppException(
        ErrorCode.MAIL_DELIVERY_NOT_CONFIGURED,
        'Password reset emails cannot be sent right now.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    const email = normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user) {
      return FORGOT_PASSWORD_MESSAGE;
    }

    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + this.resetTtlMinutes * 60_000);

    await this.prisma.$transaction([
      // Any older, still unused link is invalidated: one live link per account.
      this.prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      this.prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      }),
    ]);

    try {
      await this.mailService.sendPasswordResetEmail({
        to: user.email,
        fullName: user.fullName,
        resetLink: this.buildResetLink(rawToken),
        expiresInMinutes: this.resetTtlMinutes,
      });
    } catch (error) {
      this.logger.error(
        `Password reset email could not be sent for user ${user.id}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }

    return FORGOT_PASSWORD_MESSAGE;
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const tokenHash = hashToken(dto.token);
    const record = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });

    if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
      throw new AppException(
        ErrorCode.RESET_TOKEN_INVALID,
        'This password reset link is invalid or has expired.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, this.bcryptRounds);

    try {
      await this.prisma.$transaction(async (tx) => {
        const consumed = await tx.passwordResetToken.updateMany({
          where: { id: record.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        if (consumed.count === 0) {
          throw new AppException(
            ErrorCode.RESET_TOKEN_INVALID,
            'This password reset link is invalid or has expired.',
            HttpStatus.BAD_REQUEST,
          );
        }

        await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });

        await tx.refreshToken.updateMany({
          where: { userId: record.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      });
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        // The account disappeared between lookup and update.
        throw new AppException(
          ErrorCode.RESET_TOKEN_INVALID,
          'This password reset link is invalid or has expired.',
          HttpStatus.BAD_REQUEST,
        );
      }
      throw error;
    }
  }

  private async issueTokens(
    user: { id: string; email: string },
    rememberMe: boolean,
  ): Promise<IssuedTokens> {
    const rawRefreshToken = generateOpaqueToken();
    const ttlDays = rememberMe ? this.rememberMeTtlDays : this.refreshTtlDays;

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawRefreshToken),
        rememberMe,
        expiresAt: new Date(Date.now() + ttlDays * 86_400_000),
      },
    });

    return {
      accessToken: await this.signAccessToken(user),
      refreshToken: rawRefreshToken,
      expiresIn: this.accessTtlSeconds,
    };
  }

  private async signAccessToken(user: { id: string; email: string }): Promise<string> {
    return this.jwtService.signAsync(
      { sub: user.id, email: user.email },
      { expiresIn: this.accessTtlSeconds },
    );
  }

  private buildResetLink(token: string): string {
    const separator = this.resetUrl.includes('?') ? '&' : '?';
    return `${this.resetUrl}${separator}token=${encodeURIComponent(token)}`;
  }

  private invalidRefreshToken(): AppException {
    return new AppException(
      ErrorCode.INVALID_REFRESH_TOKEN,
      'Your session is invalid or has expired. Please sign in again.',
      HttpStatus.UNAUTHORIZED,
    );
  }
}
