'use client';

import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  Download,
  FileAudio,
  Info,
  Link2,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isErrorCode, type ErrorCode } from '@/lib/error-codes';
import type { AudioFormat, VideoPreview } from '@/lib/types';
import { TurnstileWidget } from './turnstile';

interface AnalyzeResponse {
  preview: VideoPreview;
  previewId: string;
  requiresOwnershipConfirmation: boolean;
  limits: {
    maxDurationMinutes: number;
    maxFileSizeMb: number;
    fileTtlMinutes: number;
  };
}

interface DownloadResponse {
  jobId: string;
  status: 'queued';
  pollUrl: string;
}

interface ReadyJob {
  status: 'ready';
  percent: 100;
  download: {
    url: string;
    filename: string;
    sizeBytes: number;
    contentType: string;
  };
  expiresAt: string;
  title: string;
  channel: string;
  licenseLabel: string;
}

interface ActiveJob {
  status: 'queued' | 'downloading' | 'converting';
  percent: number;
  detail?: string;
}

interface FailedJob {
  status: 'failed';
  percent: number;
  error: { code: string };
}

interface ExpiredJob {
  status: 'expired';
  percent: number;
  expiresAt?: string;
}

type JobResponse = ReadyJob | ActiveJob | FailedJob | ExpiredJob;

type ApiErrorCode = ErrorCode | 'NETWORK_ERROR' | 'UNKNOWN';

class ApiError extends Error {
  code: ApiErrorCode;
  retryAfterSeconds?: number;

  constructor(code: ApiErrorCode, retryAfterSeconds?: number) {
    super(code);
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      cache: 'no-store',
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {})
      }
    });
  } catch {
    throw new ApiError('NETWORK_ERROR');
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; retryAfterSeconds?: number } } | null)
      ?.error;
    const code =
      error?.code && isErrorCode(error.code) ? error.code : ('UNKNOWN' as ApiErrorCode);
    throw new ApiError(code, error?.retryAfterSeconds);
  }

  return payload as T;
}

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function formatCountdown(milliseconds: number): string {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function formatBytes(bytes: number, locale: string): string {
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  if (bytes >= 1024 * 1024) return `${formatter.format(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${formatter.format(bytes / 1024)} KB`;
  return `${formatter.format(bytes)} B`;
}

interface DownloaderProps {
  turnstileSiteKey: string | null;
  captchaBypass: boolean;
  fileTtlMinutes: number;
}

export function Downloader({ turnstileSiteKey, captchaBypass, fileTtlMinutes }: DownloaderProps) {
  const t = useTranslations('home');
  const p = useTranslations('preview');
  const progressT = useTranslations('progress');
  const errorsT = useTranslations('errors');
  const locale = useLocale();

  const [url, setUrl] = useState('');
  const [analyzedUrl, setAnalyzedUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [preview, setPreview] = useState<VideoPreview | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [requiresConfirmation, setRequiresConfirmation] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [format, setFormat] = useState<AudioFormat>('mp3');
  const [bitrate, setBitrate] = useState<128 | 192 | 320>(192);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [starting, setStarting] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<JobResponse | null>(null);
  const [error, setError] = useState<{ code: ApiErrorCode; retryAfterSeconds?: number } | null>(
    null
  );
  const [pollError, setPollError] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const readyHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);

  const captchaEnabled = !captchaBypass && Boolean(turnstileSiteKey);
  const captchaMisconfigured = !captchaBypass && !turnstileSiteKey;

  const errorMessage = useCallback(
    (code: string, retryAfterSeconds?: number): string => {
      if (code === 'NETWORK_ERROR') return errorsT('NETWORK_ERROR');
      if (code === 'RATE_LIMITED' && retryAfterSeconds) {
        return `${errorsT('RATE_LIMITED')} ${errorsT('RATE_LIMITED_RETRY', {
          minutes: Math.max(1, Math.ceil(retryAfterSeconds / 60))
        })}`;
      }
      if (isErrorCode(code)) return errorsT(code);
      return errorsT('UNKNOWN');
    },
    [errorsT]
  );

  useEffect(() => {
    if (!preview) return;
    const id = window.setTimeout(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    return () => window.clearTimeout(id);
  }, [preview]);

  useEffect(() => {
    if (job?.status !== 'ready') return;
    const id = window.setTimeout(() => {
      readyHeadingRef.current?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(id);
  }, [job?.status]);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    let failures = 0;

    async function poll() {
      try {
        const data = await requestJson<JobResponse>(`/api/jobs/${jobId}`);
        if (cancelled) return;
        failures = 0;
        setPollError(false);
        setJob(data);
        if (['ready', 'failed', 'expired'].includes(data.status) && timer) {
          clearInterval(timer);
          timer = null;
        }
      } catch (pollFailure) {
        if (cancelled) return;
        failures += 1;
        if (pollFailure instanceof ApiError && pollFailure.code === 'JOB_NOT_FOUND') {
          setJob({ status: 'failed', percent: 0, error: { code: 'JOB_NOT_FOUND' } });
          if (timer) clearInterval(timer);
          timer = null;
          return;
        }
        if (failures >= 4) setPollError(true);
      }
    }

    void poll();
    timer = setInterval(() => {
      void poll();
    }, 1_200);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [jobId]);

  useEffect(() => {
    if (job?.status !== 'ready' || !job.expiresAt) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [job]);

  function resetCaptcha() {
    setCaptchaToken(null);
    setCaptchaReset((value) => value + 1);
  }

  function clearResult() {
    setJobId(null);
    setJob(null);
    setPollError(false);
    setError(null);
  }

  function resetPreview() {
    setPreview(null);
    setPreviewId(null);
    setRequiresConfirmation(false);
    setConfirmed(false);
    setAnalyzedUrl('');
    clearResult();
    resetCaptcha();
  }

  function handleUrlChange(event: React.ChangeEvent<HTMLInputElement>) {
    const value = event.target.value;
    setUrl(value);
    if (preview && value.trim() !== analyzedUrl) {
      resetPreview();
    }
    if (error?.code === 'INVALID_URL' || error?.code === 'PLAYLIST_NOT_ALLOWED') {
      setError(null);
    }
  }

  async function onAnalyze(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (analyzing) return;
    const candidate = url.trim();
    if (!candidate) {
      setError({ code: 'INVALID_URL' });
      urlInputRef.current?.focus();
      return;
    }

    setAnalyzing(true);
    setError(null);
    setPreview(null);
    setPreviewId(null);
    setAnalyzedUrl('');
    setRequiresConfirmation(false);
    setConfirmed(false);
    clearResult();
    resetCaptcha();

    try {
      const data = await requestJson<AnalyzeResponse>('/api/analyze', {
        method: 'POST',
        body: JSON.stringify({ url: candidate })
      });
      setPreview(data.preview);
      setPreviewId(data.previewId);
      setRequiresConfirmation(data.requiresOwnershipConfirmation);
      setAnalyzedUrl(candidate);
    } catch (analyzeError) {
      setError(
        analyzeError instanceof ApiError
          ? { code: analyzeError.code, retryAfterSeconds: analyzeError.retryAfterSeconds }
          : { code: 'UNKNOWN' }
      );
      urlInputRef.current?.focus();
    } finally {
      setAnalyzing(false);
    }
  }

  async function onDownload() {
    if (!previewId || !preview || starting) return;
    if (requiresConfirmation && !confirmed) {
      setError({ code: 'LICENSE_CONFIRMATION_REQUIRED' });
      return;
    }
    if (captchaMisconfigured) {
      setError({ code: 'CAPTCHA_NOT_CONFIGURED' });
      return;
    }
    if (captchaEnabled && !captchaToken) {
      setError({ code: 'CAPTCHA_FAILED' });
      return;
    }

    setStarting(true);
    setError(null);
    try {
      const data = await requestJson<DownloadResponse>('/api/download', {
        method: 'POST',
        body: JSON.stringify({
          previewId,
          format,
          bitrate: format === 'mp3' ? bitrate : undefined,
          ownershipConfirmed: confirmed,
          turnstileToken: captchaToken ?? undefined
        })
      });
      setJobId(data.jobId);
      setJob({ status: 'queued', percent: 0 });
      resetCaptcha();
    } catch (downloadError) {
      setError(
        downloadError instanceof ApiError
          ? { code: downloadError.code, retryAfterSeconds: downloadError.retryAfterSeconds }
          : { code: 'UNKNOWN' }
      );
      resetCaptcha();
    } finally {
      setStarting(false);
    }
  }

  function retryJob() {
    clearResult();
    resetCaptcha();
  }

  function startOver() {
    setUrl('');
    resetPreview();
    setError(null);
    window.setTimeout(() => urlInputRef.current?.focus(), 30);
  }

  const showJobPanel = jobId !== null && job !== null;
  const readyExpired =
    job?.status === 'ready' ? new Date(job.expiresAt).getTime() <= now : false;
  const remainingMs =
    job?.status === 'ready' ? Math.max(0, new Date(job.expiresAt).getTime() - now) : 0;

  const missingRequirement =
    requiresConfirmation && !confirmed
      ? p('confirmRequired')
      : captchaMisconfigured
        ? p('captchaNotConfigured')
        : captchaEnabled && !captchaToken
          ? p('captchaRequired')
          : null;

  const downloadDisabled = starting || !previewId || Boolean(missingRequirement);

  return (
    <div className="space-y-6">
      <form
        onSubmit={onAnalyze}
        noValidate
        className="card p-4 shadow-soft sm:p-6"
        aria-labelledby="download-form-title"
      >
        <h2 id="download-form-title" className="sr-only">
          {t('urlLabel')}
        </h2>
        <label htmlFor="youtube-url" className="label">
          {t('urlLabel')}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Link2
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={urlInputRef}
              id="youtube-url"
              name="url"
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={url}
              onChange={handleUrlChange}
              placeholder={t('urlPlaceholder')}
              aria-describedby="url-help"
              aria-invalid={Boolean(error && ['INVALID_URL', 'PLAYLIST_NOT_ALLOWED'].includes(error.code))}
              className="input pl-11"
              disabled={analyzing}
            />
          </div>
          <button type="submit" className="btn-primary sm:w-auto" disabled={analyzing}>
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
            {analyzing ? t('checkingButton') : t('checkButton')}
          </button>
        </div>
        <p id="url-help" className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
          {t('urlHelp')}
        </p>

        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage(error.code, error.retryAfterSeconds)}</span>
          </div>
        ) : null}
      </form>

      {preview && !showJobPanel ? (
        <section aria-labelledby="preview-heading" className="card overflow-hidden shadow-soft">
          <div className="grid gap-0 md:grid-cols-[240px_1fr]">
            <div className="relative aspect-video bg-slate-100 md:aspect-auto md:min-h-[220px] dark:bg-slate-800">
              {/* Thumbnails come from the validated i.ytimg.com/img.youtube.com hosts. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview.thumbnailUrl}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
                referrerPolicy="no-referrer"
                width={480}
                height={270}
              />
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={
                    preview.license.isCreativeCommons
                      ? 'badge bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'badge bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                  }
                >
                  {preview.license.isCreativeCommons ? (
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {preview.license.kind === 'cc-by'
                    ? p('ccBy')
                    : preview.license.kind === 'standard'
                      ? p('standard')
                      : preview.license.kind === 'other-cc'
                        ? p('otherCc')
                        : p('unknown')}
                </span>
                <span className="badge bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatDuration(preview.durationSeconds)}
                </span>
              </div>

              <h2
                ref={headingRef}
                id="preview-heading"
                tabIndex={-1}
                className="mt-3 text-xl font-bold tracking-tight text-slate-950 focus:outline-none dark:text-white sm:text-2xl"
              >
                {preview.title}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {p('channel')}: <span className="font-medium">{preview.channel}</span>
              </p>
              <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{p('licenseVerified')}</span>
              </p>
            </div>
          </div>

          <div className="border-t border-slate-200/80 p-5 dark:border-slate-800 sm:p-6">
            <p className="flex items-start gap-2 rounded-xl bg-cyan-50 px-3.5 py-3 text-xs leading-5 text-cyan-900 dark:bg-cyan-950/40 dark:text-cyan-200">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{p('attributionEmbedded')}</span>
            </p>

            {requiresConfirmation ? (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800/70 dark:bg-amber-950/30">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-950 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  {p('permissionTitle')}
                </h3>
                <p className="mt-2 text-sm leading-6 text-amber-900 dark:text-amber-200/90">
                  {p('permissionText')}
                </p>
                <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-lg bg-white/60 p-3 text-sm font-medium text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => {
                      setConfirmed(event.target.checked);
                      if (event.target.checked) setError(null);
                    }}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded border-amber-400 accent-amber-600"
                    aria-describedby="permission-log-note"
                  />
                  <span>{p('permissionCheckbox')}</span>
                </label>
                <p
                  id="permission-log-note"
                  className="mt-2 text-xs leading-5 text-amber-800/90 dark:text-amber-300/80"
                >
                  {p('permissionLogNote')}
                </p>
              </div>
            ) : null}

            <fieldset className="mt-6">
              <legend className="label">{p('format')}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition ${
                    format === 'mp3'
                      ? 'border-cyan-500 bg-cyan-50/80 ring-1 ring-cyan-500/30 dark:border-cyan-500 dark:bg-cyan-950/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="format"
                    value="mp3"
                    checked={format === 'mp3'}
                    onChange={() => setFormat('mp3')}
                    className="sr-only"
                  />
                  <FileAudio className="h-5 w-5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-semibold text-slate-950 dark:text-white">
                      {p('mp3')}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {p('mp3Note')}
                    </span>
                  </span>
                </label>
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition ${
                    format === 'm4a'
                      ? 'border-cyan-500 bg-cyan-50/80 ring-1 ring-cyan-500/30 dark:border-cyan-500 dark:bg-cyan-950/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="format"
                    value="m4a"
                    checked={format === 'm4a'}
                    onChange={() => setFormat('m4a')}
                    className="sr-only"
                  />
                  <FileAudio className="h-5 w-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-semibold text-slate-950 dark:text-white">
                      {p('m4a')}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {p('m4aNote')}
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            {format === 'mp3' ? (
              <fieldset className="mt-5">
                <legend className="label">{p('bitrate')}</legend>
                <div className="flex flex-wrap gap-2">
                  {([128, 192, 320] as const).map((value) => (
                    <label
                      key={value}
                      className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                        bitrate === value
                          ? 'border-cyan-500 bg-cyan-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <input
                        type="radio"
                        name="bitrate"
                        value={value}
                        checked={bitrate === value}
                        onChange={() => setBitrate(value)}
                        className="sr-only"
                      />
                      {p('kbps', { value })}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {captchaEnabled && turnstileSiteKey ? (
              <div className="mt-6">
                <p className="label">{p('captcha')}</p>
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  onVerify={(token) => {
                    setCaptchaToken(token);
                    setError(null);
                  }}
                  onExpire={() => setCaptchaToken(null)}
                  resetSignal={captchaReset}
                />
              </div>
            ) : null}

            {captchaMisconfigured ? (
              <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                {p('captchaNotConfigured')}
              </p>
            ) : null}

            <div className="mt-6">
              <button
                type="button"
                onClick={onDownload}
                disabled={downloadDisabled}
                className="btn-primary w-full text-base"
                aria-describedby="download-requirements"
              >
                {starting ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-5 w-5" aria-hidden="true" />
                )}
                {starting ? p('starting') : p('download')}
              </button>
              <p
                id="download-requirements"
                className="mt-2 min-h-5 text-center text-xs text-slate-500 dark:text-slate-400"
                aria-live="polite"
              >
                {missingRequirement ?? p('rateNote')}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
                {p('expiryNote')}
              </span>
              <button
                type="button"
                onClick={resetPreview}
                className="inline-flex items-center gap-1 font-semibold text-cyan-700 hover:text-cyan-900 dark:text-cyan-400 dark:hover:text-cyan-300"
              >
                {p('analyzeAnother')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {showJobPanel && job ? (
        <section aria-labelledby="progress-heading" className="card p-5 shadow-soft sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="progress-heading"
                className="text-lg font-bold tracking-tight text-slate-950 dark:text-white"
              >
                {progressT('heading')}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {preview?.title}
              </p>
            </div>
            <StatusIcon status={readyExpired ? 'expired' : job.status} />
          </div>

          {job.status === 'ready' && !readyExpired ? (
            <div className="mt-5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <h3
                  ref={readyHeadingRef}
                  tabIndex={-1}
                  className="flex items-center gap-2 text-base font-semibold text-emerald-950 focus:outline-none dark:text-emerald-100"
                >
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  {progressT('readyTitle')}
                </h3>
                <p className="mt-1 text-sm text-emerald-900/80 dark:text-emerald-200/80">
                  {progressT('size', { size: formatBytes(job.download.sizeBytes, locale) })}
                </p>
                <a
                  href={job.download.url}
                  download={job.download.filename}
                  className="btn-primary mt-4 w-full"
                >
                  <Download className="h-5 w-5" aria-hidden="true" />
                  {progressT('saveFile', { filename: job.download.filename })}
                </a>
                <p className="mt-2 text-center text-xs text-emerald-900/80 dark:text-emerald-200/80">
                  {remainingMs < 60_000
                    ? progressT('expiresSoon')
                    : progressT('expiresAt', { time: formatCountdown(remainingMs) })}
                </p>
              </div>
              <p className="mt-4 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {progressT('readyHelp', { minutes: fileTtlMinutes })}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" onClick={startOver} className="btn-secondary">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {progressT('newVideo')}
                </button>
              </div>
            </div>
          ) : null}

          {job.status === 'ready' && readyExpired ? (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                {progressT('expired')}
              </p>
              <p className="mt-1 text-sm text-amber-900/80 dark:text-amber-200/80">
                {progressT('expiredHelp')}
              </p>
              <button type="button" onClick={retryJob} className="btn-secondary mt-4">
                {progressT('tryAgain')}
              </button>
            </div>
          ) : null}

          {['queued', 'downloading', 'converting'].includes(job.status) ? (
            <div className="mt-5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span
                  className="font-medium text-slate-800 dark:text-slate-200"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {progressT(job.status)}
                </span>
                <span className="mono text-slate-500 dark:text-slate-400">
                  {progressT('percent', { percent: Math.round(job.percent) })}
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(job.percent)}
                aria-valuetext={`${progressT(job.status)} ${Math.round(job.percent)}%`}
                aria-label={progressT('heading')}
                className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-teal-500 transition-[width] duration-500"
                  style={{ width: `${Math.max(2, Math.min(100, job.percent))}%` }}
                />
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
                {job.status === 'queued'
                  ? progressT('queuedHelp')
                  : job.status === 'downloading'
                    ? progressT('downloadingHelp')
                    : progressT('convertingHelp')}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                {progressT('etaNote')}
              </p>
              {pollError ? (
                <p className="mt-3 flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  {errorsT('NETWORK_ERROR')}
                </p>
              ) : null}
            </div>
          ) : null}

          {job.status === 'failed' ? (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
              <p className="flex items-center gap-2 text-sm font-semibold text-rose-950 dark:text-rose-100">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                {progressT('failed')}
              </p>
              <p className="mt-1 text-sm text-rose-900/80 dark:text-rose-200/80">
                {errorMessage(job.error.code)}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={retryJob} className="btn-primary">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {progressT('tryAgain')}
                </button>
                <button type="button" onClick={startOver} className="btn-secondary">
                  {progressT('newVideo')}
                </button>
              </div>
            </div>
          ) : null}

          {job.status === 'expired' ? (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                {progressT('expired')}
              </p>
              <p className="mt-1 text-sm text-amber-900/80 dark:text-amber-200/80">
                {progressT('expiredHelp')}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={retryJob} className="btn-primary">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {progressT('tryAgain')}
                </button>
                <button type="button" onClick={startOver} className="btn-secondary">
                  {progressT('newVideo')}
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

    </div>
  );
}

function StatusIcon({ status }: { status: JobResponse['status'] }) {
  if (status === 'ready') {
    return <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />;
  }
  if (status === 'failed' || status === 'expired') {
    return <AlertCircle className="h-6 w-6 text-rose-600 dark:text-rose-400" aria-hidden="true" />;
  }
  return <Loader2 className="h-6 w-6 animate-spin text-cyan-600 dark:text-cyan-400" aria-hidden="true" />;
}
