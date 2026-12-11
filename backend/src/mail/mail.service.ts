import { Inject, Injectable, Logger } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';

import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { AppConfig } from '../config/configuration';
import { APP_CONFIG } from '../config/config.module';

export interface PasswordResetEmail {
  to: string;
  fullName: string;
  resetLink: string;
  expiresInMinutes: number;
}


@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;
  private readonly isProduction: boolean;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    const mail = config.mail;
    this.isProduction = config.isProduction;
    this.from = mail.from || 'ReValuate <no-reply@revaluate.local>';

    if (mail.host) {
      this.transporter = createTransport({
        host: mail.host,
        port: mail.port,
        secure: mail.secure,
        auth: mail.user ? { user: mail.user, pass: mail.password } : undefined,
      });
    } else {
      this.transporter = null;
      this.logger.warn(
        'SMTP is not configured - password reset emails will not be delivered.',
      );
    }
  }

  get isConfigured(): boolean {
    return this.transporter !== null;
  }

  async sendPasswordResetEmail(message: PasswordResetEmail): Promise<void> {
    if (!this.transporter) {
      if (this.isProduction) {
        throw new AppException(
          ErrorCode.MAIL_DELIVERY_NOT_CONFIGURED,
          'Password reset emails cannot be sent right now.',
          503,
        );
      }

      this.logger.warn(
        `Password reset email for ${this.maskEmail(message.to)} was not sent (SMTP is not configured).`,
      );
      return;
    }

    const subject = 'Reset your ReValuate password';
    const text = [
      `Hi ${message.fullName},`,
      '',
      'We received a request to reset your ReValuate password.',
      `Open this link to choose a new password: ${message.resetLink}`,
      '',
      `The link expires in ${message.expiresInMinutes} minutes and can be used once.`,
      'If you did not request this, you can safely ignore this email.',
      '',
      'ReValuate - less waste, more value.',
    ].join('\n');

    const html = `
      <p>Hi ${this.escapeHtml(message.fullName)},</p>
      <p>We received a request to reset your ReValuate password.</p>
      <p><a href="${this.escapeHtml(message.resetLink)}">Choose a new password</a></p>
      <p>The link expires in ${message.expiresInMinutes} minutes and can be used once.</p>
      <p>If you did not request this, you can safely ignore this email.</p>
      <p>ReValuate - less waste, more value.</p>
    `.trim();

    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject,
      text,
      html,
    });
  }

  private maskEmail(email: string): string {
    const [localPart, domain] = email.split('@');
    if (!domain) {
      return '***';
    }
    const visible = localPart.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(1, localPart.length - 2))}@${domain}`;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
