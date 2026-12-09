import { getEnv } from './env';
import { AppError } from './errors';
import { logger } from './logger';

interface TurnstileResponse {
  success: boolean;
  'error-codes'?: string[];
}

export async function verifyTurnstile(
  token: unknown,
  remoteIp?: string
): Promise<void> {
  const env = getEnv();

  if (env.turnstileBypass) {
    if (env.isProduction) {
      logger.warn('turnstile_bypass_active_in_production');
    }
    return;
  }

  if (!env.turnstileSecretKey) {
    throw new AppError('CAPTCHA_NOT_CONFIGURED', 503);
  }
  if (typeof token !== 'string' || token.length < 1 || token.length > 2048) {
    throw new AppError('CAPTCHA_FAILED', 400);
  }

  const body = new URLSearchParams();
  body.set('secret', env.turnstileSecretKey);
  body.set('response', token);
  if (remoteIp && remoteIp !== 'unknown') body.set('remoteip', remoteIp);

  let response: Response;
  try {
    response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(5_000)
    });
  } catch (error) {
    logger.warn('turnstile_network_error', {
      message: error instanceof Error ? error.message : 'unknown'
    });
    throw new AppError('CAPTCHA_UNAVAILABLE', 503);
  }

  if (!response.ok) {
    logger.warn('turnstile_http_error', { status: response.status });
    throw new AppError('CAPTCHA_UNAVAILABLE', 503);
  }

  let result: TurnstileResponse;
  try {
    result = (await response.json()) as TurnstileResponse;
  } catch {
    throw new AppError('CAPTCHA_UNAVAILABLE', 503);
  }

  if (!result.success) {
    logger.info('turnstile_rejected', { codes: (result['error-codes'] ?? []).join(',') });
    throw new AppError('CAPTCHA_FAILED', 400);
  }
}
