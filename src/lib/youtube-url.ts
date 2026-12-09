/**
 * Strict YouTube URL parsing.
 *
 * Only youtube.com, www.youtube.com, m.youtube.com, music.youtube.com and
 * youtu.be are accepted. Playlists are always rejected. The only value ever
 * handed to yt-dlp is a canonical https://www.youtube.com/watch?v=<id> URL,
 * which prevents SSRF and argument injection.
 */

export type UrlValidationCode = 'INVALID_URL' | 'PLAYLIST_NOT_ALLOWED';

export type UrlValidationResult =
  | { ok: true; videoId: string; canonicalUrl: string }
  | { ok: false; code: UrlValidationCode };

const ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be'
]);

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const PATH_PREFIXES = new Set(['shorts', 'embed', 'live', 'v']);

function fail(code: UrlValidationCode): UrlValidationResult {
  return { ok: false, code };
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/**
 * Accepts a bare hostname ("youtube.com/watch?v=...") to be friendly, but
 * still validates it through the exact host allowlist afterwards.
 */
function addSchemeIfMissing(input: string): string {
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(input)) return input;
  return `https://${input}`;
}

export function normalizeYouTubeUrl(rawInput: unknown): UrlValidationResult {
  if (typeof rawInput !== 'string') return fail('INVALID_URL');

  const input = rawInput.trim();
  if (!input || input.length > 2048) return fail('INVALID_URL');
  // Reject NUL bytes, control characters and embedded whitespace. Real URLs
  // never need these, and they make parsing ambiguous.
  if (/[\u0000-\u001f\u007f\s]/.test(input)) return fail('INVALID_URL');

  let url: URL;
  try {
    url = new URL(addSchemeIfMissing(input));
  } catch {
    return fail('INVALID_URL');
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return fail('INVALID_URL');
  }
  if (url.username || url.password) return fail('INVALID_URL');
  if (url.port && url.port !== '443' && url.port !== '80') {
    return fail('INVALID_URL');
  }

  const host = url.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) return fail('INVALID_URL');

  // A `list` parameter means the user is on a playlist; never process those.
  if (url.searchParams.has('list') || url.searchParams.has('listType')) {
    return fail('PLAYLIST_NOT_ALLOWED');
  }

  const pathname = url.pathname.replace(/\/+$/, '');
  if (pathname === '/playlist' || pathname.startsWith('/playlist/')) {
    return fail('PLAYLIST_NOT_ALLOWED');
  }

  let videoId: string | null = null;

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length === 1) {
      const decoded = safeDecode(segments[0]);
      if (decoded && VIDEO_ID_RE.test(decoded)) videoId = decoded;
    }
  } else {
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length === 1 && segments[0] === 'watch') {
      const decoded = safeDecode(url.searchParams.get('v') ?? '');
      if (decoded && VIDEO_ID_RE.test(decoded)) videoId = decoded;
    } else if (segments.length === 2 && PATH_PREFIXES.has(segments[0])) {
      const decoded = safeDecode(segments[1]);
      if (decoded && VIDEO_ID_RE.test(decoded)) videoId = decoded;
    }
  }

  if (!videoId) return fail('INVALID_URL');

  return {
    ok: true,
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`
  };
}

export function buildCanonicalUrl(videoId: string): string {
  if (!VIDEO_ID_RE.test(videoId)) throw new Error('Invalid video id');
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function isValidVideoId(videoId: string): boolean {
  return VIDEO_ID_RE.test(videoId);
}
