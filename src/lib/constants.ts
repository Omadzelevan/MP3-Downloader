export const MAX_DURATION_SECONDS = 20 * 60;
export const DEFAULT_FILE_TTL_MINUTES = 30;
export const DOWNLOAD_RATE_LIMIT_PER_HOUR = 5;
export const ANALYZE_RATE_LIMIT_PER_HOUR = 30;
export const DMCA_RATE_LIMIT_PER_HOUR = 3;

export const DOWNLOAD_QUEUE_NAME = 'freetune-downloads';
export const CLEANUP_QUEUE_NAME = 'freetune-file-cleanup';

export const FORMAT_CONTENT_TYPES = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4'
} as const;

export const MP3_BITRATES = [128, 192, 320] as const;
export const M4A_BITRATE = 256;

export const JOB_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const FILE_TOKEN_RE = /^[0-9a-f]{48}$/;
