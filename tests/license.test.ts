import { describe, expect, it } from 'vitest';
import { buildAttributionText, detectLicense } from '@/lib/license';

describe('detectLicense', () => {
  it('accepts the exact YouTube Creative Commons Attribution value', () => {
    const license = detectLicense('Creative Commons Attribution license (reuse allowed)');
    expect(license.kind).toBe('cc-by');
    expect(license.isCreativeCommons).toBe(true);
    expect(license.label).toContain('Creative Commons Attribution');
  });

  it('accepts common CC BY variants', () => {
    expect(detectLicense('Creative Commons Attribution 4.0 International').kind).toBe('cc-by');
    expect(detectLicense('creative commons attribution').kind).toBe('cc-by');
    expect(detectLicense('CC BY 4.0').isCreativeCommons).toBe(false);
  });

  it('does not accept more restrictive Creative Commons licenses', () => {
    expect(detectLicense('Creative Commons Attribution-NonCommercial').kind).toBe('other-cc');
    expect(detectLicense('Creative Commons Attribution-NoDerivatives').kind).toBe('other-cc');
    expect(detectLicense('Creative Commons Attribution-ShareAlike').kind).toBe('other-cc');
    expect(detectLicense('Creative Commons Attribution-NonCommercial').isCreativeCommons).toBe(false);
  });

  it('classifies missing licenses as unknown', () => {
    expect(detectLicense(null).kind).toBe('unknown');
    expect(detectLicense(undefined).kind).toBe('unknown');
    expect(detectLicense('   ').kind).toBe('unknown');
    expect(detectLicense(42).kind).toBe('unknown');
  });

  it('classifies the standard YouTube license', () => {
    const license = detectLicense('Standard YouTube License');
    expect(license.kind).toBe('standard');
    expect(license.isCreativeCommons).toBe(false);
  });

  it('normalizes whitespace in the raw value', () => {
    expect(detectLicense('Creative   Commons\nAttribution license').raw).toBe(
      'Creative Commons Attribution license'
    );
  });
});

describe('buildAttributionText', () => {
  const base = {
    title: 'My Video',
    channel: 'My Channel',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
  };

  it('includes title, channel, URL and CC BY license for CC downloads', () => {
    const text = buildAttributionText({
      ...base,
      license: detectLicense('Creative Commons Attribution license (reuse allowed)'),
      ownershipConfirmed: false
    });
    expect(text).toContain('My Video');
    expect(text).toContain('My Channel');
    expect(text).toContain(base.url);
    expect(text).toContain('Creative Commons Attribution');
  });

  it('records the permission basis for authorized non-CC downloads', () => {
    const text = buildAttributionText({
      ...base,
      license: detectLicense('Standard YouTube License'),
      ownershipConfirmed: true
    });
    expect(text).toContain("rights holder's permission");
    expect(text).toContain(base.url);
  });
});
