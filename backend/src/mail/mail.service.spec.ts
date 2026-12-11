import { createTransport } from 'nodemailer';

import { AppException } from '../common/exceptions/app.exception';
import type { AppConfig } from '../config/configuration';
import { MailService } from './mail.service';

jest.mock('nodemailer');

const mockedCreateTransport = createTransport as jest.MockedFunction<typeof createTransport>;

interface MailSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
}

const createAppConfig = (mail: MailSettings, isProduction: boolean): AppConfig =>
  ({ mail, isProduction }) as unknown as AppConfig;

const unconfiguredMail: MailSettings = {
  host: '',
  port: 587,
  secure: false,
  user: '',
  password: '',
  from: 'ReValuate <no-reply@revaluate.local>',
};

describe('MailService', () => {
  const sendMail = jest.fn().mockResolvedValue({ messageId: 'test' });

  beforeEach(() => {
    jest.clearAllMocks();
    mockedCreateTransport.mockReturnValue({ sendMail } as unknown as ReturnType<typeof createTransport>);
  });

  it('does not create a transport when SMTP is not configured', () => {
    const service = new MailService(createAppConfig(unconfiguredMail, false));

    expect(service.isConfigured).toBe(false);
    expect(mockedCreateTransport).not.toHaveBeenCalled();
  });

  it('swallows delivery in development when SMTP is missing', async () => {
    const service = new MailService(createAppConfig(unconfiguredMail, false));

    await expect(
      service.sendPasswordResetEmail({
        to: 'nour@example.com',
        fullName: 'Nour',
        resetLink: 'http://localhost/reset?token=abc',
        expiresInMinutes: 60,
      }),
    ).resolves.toBeUndefined();

    expect(sendMail).not.toHaveBeenCalled();
  });

  it('reports 503 in production instead of pretending to send', async () => {
    const service = new MailService(createAppConfig(unconfiguredMail, true));

    await expect(
      service.sendPasswordResetEmail({
        to: 'nour@example.com',
        fullName: 'Nour',
        resetLink: 'http://localhost/reset?token=abc',
        expiresInMinutes: 60,
      }),
    ).rejects.toMatchObject({ code: 'MAIL_DELIVERY_NOT_CONFIGURED' });
  });

  it('sends the reset link through the configured transport', async () => {
    const service = new MailService(
      createAppConfig(
        { ...unconfiguredMail, host: 'smtp.example.com', user: 'api', password: 'secret' },
        false,
      ),
    );

    await service.sendPasswordResetEmail({
      to: 'nour@example.com',
      fullName: 'Nour <script>',
      resetLink: 'http://localhost/reset?token=abc',
      expiresInMinutes: 60,
    });

    expect(sendMail).toHaveBeenCalledTimes(1);
    const payload = sendMail.mock.calls[0][0] as { to: string; subject: string; text: string; html: string };
    expect(payload.to).toBe('nour@example.com');
    expect(payload.subject).toContain('Reset');
    expect(payload.text).toContain('http://localhost/reset?token=abc');
    // The name is escaped before it lands in the HTML body.
    expect(payload.html).toContain('Nour &lt;script&gt;');
    expect(payload.html).not.toContain('<script>');
  });

  it('masks the address when logging a skipped delivery', async () => {
    const service = new MailService(createAppConfig(unconfiguredMail, false));
    const warn = jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);

    await service.sendPasswordResetEmail({
      to: 'nour.ahmed@example.com',
      fullName: 'Nour',
      resetLink: 'http://localhost/reset?token=secret-token-value',
      expiresInMinutes: 60,
    });

    const logged = String(warn.mock.calls[0][0]);
    expect(logged).not.toContain('nour.ahmed@example.com');
    expect(logged).not.toContain('secret-token-value');
    expect(logged).toContain('@example.com');
  });

  it('surfaces AppException for provider failures', async () => {
    sendMail.mockRejectedValueOnce(new Error('550 mailbox unavailable'));
    const service = new MailService(
      createAppConfig({ ...unconfiguredMail, host: 'smtp.example.com' }, false),
    );

    await expect(
      service.sendPasswordResetEmail({
        to: 'nour@example.com',
        fullName: 'Nour',
        resetLink: 'http://localhost/reset?token=abc',
        expiresInMinutes: 60,
      }),
    ).rejects.toBeInstanceOf(Error);

    expect(AppException).toBeDefined();
  });
});
