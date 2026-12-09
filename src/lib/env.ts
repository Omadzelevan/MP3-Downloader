import path from 'node:path';

function readString(name: string, fallback = ''): string {
  const value = process.env[name];
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function readInt(name: string, fallback: number, min: number, max: number): number {
  const raw = readString(name);
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

function readBool(name: string, fallback = false): boolean {
  const raw = readString(name).toLowerCase();
  if (!raw) return fallback;
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on';
}

export interface AppEnv {
  isProduction: boolean;
  redisUrl: string;
  downloadDir: string;
  logDir: string;
  fileTtlMinutes: number;
  maxFileSizeMb: number;
  maxDurationSeconds: number;
  downloadsPerHour: number;
  analyzePerHour: number;
  turnstileSiteKey: string;
  turnstileSecretKey: string;
  turnstileBypass: boolean;
  trustProxy: boolean;
  consentHashSecret: string;
  ytdlpPath: string;
  ffmpegPath: string;
  ytdlpCookiesFile: string;
  ytdlpProxy: string;
  metadataTimeoutMs: number;
  downloadTimeoutMs: number;
  ffmpegTimeoutMs: number;
  workerConcurrency: number;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassword: string;
  dmcaEmail: string;
  dmcaFromEmail: string;
  adsenseClient: string;
  adsenseSlotTop: string;
  adsenseSlotSidebar: string;
  siteUrl: string;
}

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;

  const isProduction = process.env.NODE_ENV === 'production';
  const cwd = process.cwd();
  const env: AppEnv = {
    isProduction,
    redisUrl: readString('REDIS_URL', 'redis://127.0.0.1:6379'),
    downloadDir: path.resolve(cwd, readString('DOWNLOAD_DIR', '.data/downloads')),
    logDir: path.resolve(cwd, readString('LOG_DIR', '.data/logs')),
    fileTtlMinutes: readInt('FILE_TTL_MINUTES', 30, 1, 24 * 60),
    maxFileSizeMb: readInt('MAX_FILE_SIZE_MB', 250, 1, 2048),
    maxDurationSeconds: readInt('MAX_DURATION_SECONDS', 20 * 60, 30, 20 * 60),
    downloadsPerHour: readInt('RATE_LIMIT_DOWNLOADS_PER_HOUR', 5, 1, 1000),
    analyzePerHour: readInt('RATE_LIMIT_ANALYZE_PER_HOUR', 30, 1, 10000),
    turnstileSiteKey: readString('TURNSTILE_SITE_KEY'),
    turnstileSecretKey: readString('TURNSTILE_SECRET_KEY'),
    turnstileBypass: readBool('TURNSTILE_BYPASS', false),
    trustProxy: readBool('TRUST_PROXY', false),
    consentHashSecret: readString('CONSENT_HASH_SECRET', isProduction ? '' : 'dev-only-consent-secret-change-me'),
    ytdlpPath: readString('YTDLP_PATH', 'yt-dlp'),
    ffmpegPath: readString('FFMPEG_PATH', 'ffmpeg'),
    ytdlpCookiesFile: readString('YTDLP_COOKIES_FILE'),
    ytdlpProxy: readString('YTDLP_PROXY'),
    metadataTimeoutMs: readInt('METADATA_TIMEOUT_MS', 45_000, 5_000, 180_000),
    downloadTimeoutMs: readInt('DOWNLOAD_TIMEOUT_MS', 15 * 60_000, 30_000, 60 * 60_000),
    ffmpegTimeoutMs: readInt('FFMPEG_TIMEOUT_MS', 5 * 60_000, 10_000, 30 * 60_000),
    workerConcurrency: readInt('WORKER_CONCURRENCY', 2, 1, 16),
    smtpHost: readString('SMTP_HOST'),
    smtpPort: readInt('SMTP_PORT', 587, 1, 65535),
    smtpSecure: readBool('SMTP_SECURE', false),
    smtpUser: readString('SMTP_USER'),
    smtpPassword: readString('SMTP_PASSWORD'),
    dmcaEmail: readString('DMCA_EMAIL'),
    dmcaFromEmail: readString('DMCA_FROM_EMAIL', readString('SMTP_USER')),
    adsenseClient: readString('ADSENSE_CLIENT'),
    adsenseSlotTop: readString('ADSENSE_SLOT_TOP'),
    adsenseSlotSidebar: readString('ADSENSE_SLOT_SIDEBAR'),
    siteUrl: readString('SITE_URL', 'http://localhost:3000').replace(/\/+$/, '')
  };

  cached = env;
  return env;
}

/**
 * Configuration problems are returned instead of thrown at import time so the
 * Next.js build can complete without production secrets present.
 */
export function getConfigProblems(env: AppEnv = getEnv()): string[] {
  const problems: string[] = [];
  if (!env.isProduction) return problems;

  if (!env.consentHashSecret || env.consentHashSecret.length < 24) {
    problems.push('CONSENT_HASH_SECRET must be at least 24 characters in production');
  }
  if (!env.turnstileBypass) {
    if (!env.turnstileSecretKey) problems.push('TURNSTILE_SECRET_KEY is required in production');
    if (!env.turnstileSiteKey) problems.push('TURNSTILE_SITE_KEY is required in production');
  }
  if (!env.dmcaEmail) problems.push('DMCA_EMAIL is recommended so take-down notices reach a human');
  if (!/^redis:\/\//.test(env.redisUrl) && !/^rediss:\/\//.test(env.redisUrl)) {
    problems.push('REDIS_URL must be a redis:// or rediss:// URL');
  }
  return problems;
}

/** Re-exported for tests that need a clean env cache. */
export function resetEnvCache(): void {
  cached = null;
}
