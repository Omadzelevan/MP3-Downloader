import { describe, expect, it } from 'vitest';
import { isValidVideoId, normalizeYouTubeUrl } from '@/lib/youtube-url';

const ID = 'dQw4w9WgXcQ';

describe('normalizeYouTubeUrl', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}`, ID],
    [`https://youtube.com/watch?v=${ID}`, ID],
    [`http://youtube.com/watch?v=${ID}`, ID],
    [`https://m.youtube.com/watch?v=${ID}&feature=share`, ID],
    [`https://music.youtube.com/watch?v=${ID}`, ID],
    [`https://youtu.be/${ID}`, ID],
    [`https://www.youtu.be/${ID}?t=12`, ID],
    [`https://www.youtube.com/shorts/${ID}`, ID],
    [`https://www.youtube.com/embed/${ID}`, ID],
    [`https://www.youtube.com/live/${ID}?feature=share`, ID],
    [`youtube.com/watch?v=${ID}`, ID]
  ])('accepts %s', (input, expectedId) => {
    const result = normalizeYouTubeUrl(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.videoId).toBe(expectedId);
      expect(result.canonicalUrl).toBe(`https://www.youtube.com/watch?v=${expectedId}`);
    }
  });

  it.each([
    '',
    'not a url',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://evil.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
    'https://evilyoutube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=too-short',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQx',
    'https://www.youtube.com/watch',
    'https://www.youtube.com/channel/UC123',
    'https://user:pass@youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ/extra'
  ])('rejects %s', (input) => {
    const result = normalizeYouTubeUrl(input);
    expect(result.ok).toBe(false);
  });

  it('trims surrounding whitespace but rejects embedded whitespace', () => {
    expect(normalizeYouTubeUrl(`  https://youtu.be/${ID}  `).ok).toBe(true);
    expect(normalizeYouTubeUrl(`https://youtu.be/${ID} extra`).ok).toBe(false);
  });

  it('rejects playlists even when a video id is present', () => {
    const result = normalizeYouTubeUrl(
      `https://www.youtube.com/watch?v=${ID}&list=PL1234567890&index=2`
    );
    expect(result).toEqual({ ok: false, code: 'PLAYLIST_NOT_ALLOWED' });

    const playlist = normalizeYouTubeUrl('https://www.youtube.com/playlist?list=PL1234567890');
    expect(playlist).toEqual({ ok: false, code: 'PLAYLIST_NOT_ALLOWED' });
  });

  it('rejects non-string input', () => {
    expect(normalizeYouTubeUrl(null).ok).toBe(false);
    expect(normalizeYouTubeUrl(42).ok).toBe(false);
    expect(normalizeYouTubeUrl({ url: 'x' }).ok).toBe(false);
  });

  it('validates video ids independently', () => {
    expect(isValidVideoId(ID)).toBe(true);
    expect(isValidVideoId('abc')).toBe(false);
    expect(isValidVideoId('dQw4w9WgXc!')).toBe(false);
  });
});
