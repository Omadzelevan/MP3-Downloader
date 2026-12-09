import { AppError } from './errors';
import { detectLicense } from './license';
import type { VideoPreview } from './types';

export interface RawFormat {
  format_id?: string;
  vcodec?: string | null;
  acodec?: string | null;
  abr?: number | null;
  tbr?: number | null;
  filesize?: number | null;
  filesize_approx?: number | null;
}

export interface RawYtDlpInfo {
  _type?: string;
  entries?: unknown[];
  id?: string;
  title?: string;
  track?: string;
  artist?: string;
  uploader?: string;
  channel?: string;
  creator?: string;
  uploader_url?: string;
  channel_url?: string;
  duration?: number | null;
  thumbnail?: string;
  thumbnails?: Array<{ url?: string; preference?: number }> | null;
  license?: string | null;
  upload_date?: string | null;
  is_live?: boolean | null;
  live_status?: string | null;
  availability?: string | null;
  filesize_approx?: number | null;
  formats?: RawFormat[];
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function isYouTubePageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtu.be'
    );
  } catch {
    return false;
  }
}

function isYouTubeThumbnailUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return host === 'ytimg.com' || host.endsWith('.ytimg.com') || host === 'img.youtube.com';
  } catch {
    return false;
  }
}

function pickThumbnail(info: RawYtDlpInfo, videoId: string): string {
  if (isYouTubeThumbnailUrl(info.thumbnail)) return info.thumbnail;
  if (Array.isArray(info.thumbnails)) {
    const sorted = [...info.thumbnails]
      .filter((thumb): thumb is { url: string; preference?: number } =>
        Boolean(thumb && isYouTubeThumbnailUrl(thumb.url))
      )
      .sort((a, b) => (b.preference ?? 0) - (a.preference ?? 0));
    if (sorted[0]) return sorted[0].url;
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function estimateAudioBytes(info: RawYtDlpInfo): number | null {
  const formats = Array.isArray(info.formats) ? info.formats : [];
  const audioOnly = formats.filter(
    (format) =>
      format &&
      (format.vcodec === 'none' || !format.vcodec) &&
      typeof format.acodec === 'string' &&
      format.acodec !== 'none'
  );

  if (audioOnly.length > 0) {
    let best: { size: number; score: number } | null = null;
    for (const format of audioOnly) {
      const score = format.abr ?? format.tbr ?? 0;
      const directSize = format.filesize ?? format.filesize_approx ?? null;
      const size =
        directSize && directSize > 0
          ? directSize
          : format.abr && info.duration
            ? Math.round((format.abr * 1000 * info.duration) / 8)
            : 0;
      if (size > 0 && (!best || score > best.score)) {
        best = { size, score };
      }
    }
    if (best) return best.size;
  }

  if (typeof info.filesize_approx === 'number' && info.filesize_approx > 0) {
    return info.filesize_approx;
  }
  return null;
}

export interface NormalizeOptions {
  videoId: string;
  canonicalUrl: string;
  maxDurationSeconds: number;
  maxFileSizeBytes: number;
}

/**
 * Converts untrusted yt-dlp JSON into a small, validated preview object.
 * Throws AppError with a public error code for every rejection.
 */
export function normalizeVideoInfo(info: RawYtDlpInfo, options: NormalizeOptions): VideoPreview {
  if (!info || typeof info !== 'object') {
    throw new AppError('METADATA_FAILED', 502, { message: 'Invalid metadata response' });
  }
  if (info._type === 'playlist' || Array.isArray(info.entries)) {
    throw new AppError('PLAYLIST_NOT_ALLOWED', 400);
  }
  if (info.id && info.id !== options.videoId) {
    throw new AppError('VIDEO_UNAVAILABLE', 422, { message: 'Metadata video id mismatch' });
  }
  if (info.is_live || info.live_status === 'is_live' || info.live_status === 'is_upcoming') {
    throw new AppError('VIDEO_LIVE', 422);
  }
  if (
    info.availability &&
    !['public', 'unlisted'].includes(info.availability.toLowerCase())
  ) {
    throw new AppError('VIDEO_UNAVAILABLE', 422);
  }

  const duration = Number(info.duration);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new AppError('VIDEO_UNAVAILABLE', 422, { message: 'Missing duration' });
  }
  if (duration > options.maxDurationSeconds) {
    throw new AppError('VIDEO_TOO_LONG', 422, {
      message: `Video is longer than ${Math.floor(options.maxDurationSeconds / 60)} minutes`
    });
  }

  const title = cleanText(info.title ?? info.track, 300);
  if (!title) {
    throw new AppError('VIDEO_UNAVAILABLE', 422, { message: 'Missing title' });
  }
  const channel =
    cleanText(info.channel ?? info.uploader ?? info.artist ?? info.creator, 200) || 'Unknown channel';

  const filesizeApproxBytes = estimateAudioBytes(info);
  if (filesizeApproxBytes && filesizeApproxBytes > options.maxFileSizeBytes) {
    throw new AppError('VIDEO_TOO_LARGE', 422);
  }

  const uploadDate =
    typeof info.upload_date === 'string' && /^\d{8}$/.test(info.upload_date)
      ? `${info.upload_date.slice(0, 4)}-${info.upload_date.slice(4, 6)}-${info.upload_date.slice(6, 8)}`
      : null;

  const channelUrl = isYouTubePageUrl(info.channel_url)
    ? info.channel_url
    : isYouTubePageUrl(info.uploader_url)
      ? info.uploader_url
      : null;

  return {
    videoId: options.videoId,
    canonicalUrl: options.canonicalUrl,
    title,
    channel,
    channelUrl,
    durationSeconds: Math.round(duration),
    thumbnailUrl: pickThumbnail(info, options.videoId),
    license: detectLicense(info.license),
    uploadDate,
    filesizeApproxBytes: filesizeApproxBytes ? Math.round(filesizeApproxBytes) : null
  };
}
