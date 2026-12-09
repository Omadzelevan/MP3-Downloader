import type { LicenseInfo } from './types';

const CC_ATTRIBUTION_RE = /creative\s*commons[\s-]+attribution/i;
const CC_ANY_RE = /creative\s*commons/i;
const CC_RESTRICTIVE_RE = /non[-\s]?commercial|no[-\s]?deriv|share[-\s]?alike/i;

/**
 * Classifies the license reported by yt-dlp.
 *
 * YouTube only exposes "Creative Commons Attribution license (reuse allowed)"
 * as its CC option, but we also guard against future/verbose variants. A
 * CC BY-NC/ND/SA license is NOT accepted as "Creative Commons Attribution"
 * because it carries extra restrictions.
 */
export function detectLicense(licenseValue: unknown): LicenseInfo {
  const raw =
    typeof licenseValue === 'string' && licenseValue.trim()
      ? licenseValue.trim().replace(/\s+/g, ' ')
      : null;

  if (!raw) {
    return {
      kind: 'unknown',
      isCreativeCommons: false,
      label: 'No license information reported by YouTube',
      raw: null
    };
  }

  if (CC_ATTRIBUTION_RE.test(raw) && !CC_RESTRICTIVE_RE.test(raw)) {
    return {
      kind: 'cc-by',
      isCreativeCommons: true,
      label: 'Creative Commons Attribution (CC BY)',
      raw
    };
  }

  if (CC_ANY_RE.test(raw)) {
    return {
      kind: 'other-cc',
      isCreativeCommons: false,
      label: 'Creative Commons with additional restrictions',
      raw
    };
  }

  return {
    kind: 'standard',
    isCreativeCommons: false,
    label: 'Standard YouTube license',
    raw
  };
}

/** Creative Commons requires attribution; permission-based downloads do not. */
export function buildAttributionText(input: {
  title: string;
  channel: string;
  url: string;
  license: LicenseInfo;
  ownershipConfirmed: boolean;
}): string {
  const base = `"${input.title}" by ${input.channel} — ${input.url}`;
  if (input.license.isCreativeCommons) {
    return `Licensed under ${input.license.label}. Original work: ${base}.`;
  }
  if (input.ownershipConfirmed) {
    return `Downloaded by the rights holder or with the rights holder's permission. Original work: ${base}.`;
  }
  return `Original work: ${base}. License: ${input.license.raw ?? 'not reported'}.`;
}
