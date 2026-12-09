export type AudioFormat = 'mp3' | 'm4a';

export type Mp3Bitrate = 128 | 192 | 320;

export type LicenseKind = 'cc-by' | 'standard' | 'unknown' | 'other-cc';

export interface LicenseInfo {
  /** Machine-readable license classification. */
  kind: LicenseKind;
  /** True only for Creative Commons Attribution (CC BY). */
  isCreativeCommons: boolean;
  /** Human-readable label in English (server-side value). */
  label: string;
  /** Raw license string returned by yt-dlp, if any. */
  raw: string | null;
}

export interface VideoPreview {
  videoId: string;
  canonicalUrl: string;
  title: string;
  channel: string;
  channelUrl: string | null;
  durationSeconds: number;
  thumbnailUrl: string;
  license: LicenseInfo;
  uploadDate: string | null;
  filesizeApproxBytes: number | null;
}

export interface StoredPreview extends VideoPreview {
  previewId: string;
  createdAt: string;
  ipHash: string;
}

export type JobPhase =
  | 'queued'
  | 'downloading'
  | 'converting'
  | 'ready'
  | 'failed'
  | 'expired';

export interface JobProgress {
  status: Exclude<JobPhase, 'expired'>;
  percent: number;
  detail?: string;
}

export interface DownloadResult {
  token: string;
  filename: string;
  sizeBytes: number;
  contentType: string;
  expiresAt: string;
  videoId: string;
  title: string;
  channel: string;
  licenseLabel: string;
}

export interface DownloadJobData {
  jobId: string;
  previewId: string;
  ipHash: string;
  canonicalUrl: string;
  videoId: string;
  title: string;
  channel: string;
  channelUrl: string | null;
  durationSeconds: number;
  uploadDate: string | null;
  license: LicenseInfo;
  ownershipConfirmed: boolean;
  format: AudioFormat;
  bitrate: number;
  requestedAt: string;
  errorCode?: string;
}

export interface FileRecord {
  token: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  expiresAt: string;
  createdAt: string;
  jobId: string;
  videoId: string;
  title: string;
  channel: string;
  licenseLabel: string;
}
