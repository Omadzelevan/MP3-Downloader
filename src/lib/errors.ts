import type { ErrorCode } from './error-codes';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly retryAfterSeconds?: number;
  readonly publicMessage?: string;

  constructor(
    code: ErrorCode,
    status = 400,
    options: { message?: string; retryAfterSeconds?: number; cause?: unknown } = {}
  ) {
    super(options.message ?? code, options.cause ? { cause: options.cause } : undefined);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function toErrorCode(error: unknown, fallback: ErrorCode = 'INTERNAL_ERROR'): ErrorCode {
  return isAppError(error) ? error.code : fallback;
}
