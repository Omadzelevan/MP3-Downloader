import type { NextRequest } from 'next/server';
import {
  getRequestIdentity,
  handleApiError,
  jsonError,
  jsonOk,
  methodNotAllowed
} from '@/lib/api';
import { JOB_ID_RE } from '@/lib/constants';
import { AppError } from '@/lib/errors';
import { getDownloadQueue } from '@/lib/queue';
import type { DownloadJobData, DownloadResult, JobProgress } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function readProgress(value: unknown): JobProgress {
  if (value && typeof value === 'object') {
    const progress = value as Partial<JobProgress>;
    const status =
      progress.status &&
      ['queued', 'downloading', 'converting', 'ready', 'failed'].includes(progress.status)
        ? progress.status
        : 'downloading';
    const percent =
      typeof progress.percent === 'number' && Number.isFinite(progress.percent)
        ? Math.max(0, Math.min(100, Math.round(progress.percent)))
        : 0;
    return { status, percent, detail: typeof progress.detail === 'string' ? progress.detail : undefined };
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { status: 'downloading', percent: Math.max(0, Math.min(100, Math.round(value))) };
  }
  return { status: 'downloading', percent: 0 };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { jobId: string } }
): Promise<Response> {
  try {
    if (!JOB_ID_RE.test(params.jobId)) {
      return jsonError('JOB_NOT_FOUND', 404);
    }

    const job = await getDownloadQueue().getJob(params.jobId);
    if (!job) return jsonError('JOB_NOT_FOUND', 404);

    // Jobs are private to the client that created them, mirroring the
    // preview binding. Unknown and foreign jobs look identical.
    const identity = getRequestIdentity(request);
    const ownerHash = (job.data as Partial<DownloadJobData> | undefined)?.ipHash;
    if (ownerHash && ownerHash !== identity.ipHash) {
      return jsonError('JOB_NOT_FOUND', 404);
    }

    const state = await job.getState();

    if (state === 'completed') {
      const result = job.returnvalue as DownloadResult | null;
      if (!result) return jsonError('JOB_NOT_FOUND', 404);
      if (new Date(result.expiresAt).getTime() <= Date.now()) {
        return jsonOk({
          status: 'expired',
          percent: 100,
          expiresAt: result.expiresAt
        });
      }
      return jsonOk({
        status: 'ready',
        percent: 100,
        download: {
          url: `/api/files/${result.token}`,
          filename: result.filename,
          sizeBytes: result.sizeBytes,
          contentType: result.contentType
        },
        expiresAt: result.expiresAt,
        title: result.title,
        channel: result.channel,
        licenseLabel: result.licenseLabel
      });
    }

    if (state === 'failed') {
      return jsonOk({
        status: 'failed',
        percent: 0,
        error: {
          code: job.data?.errorCode ?? 'DOWNLOAD_FAILED'
        }
      });
    }

    if (state === 'active') {
      return jsonOk(readProgress(job.progress));
    }

    return jsonOk({ status: 'queued', percent: 0 });
  } catch (error) {
    if (error instanceof AppError) return handleApiError(error);
    return handleApiError(error);
  }
}

export function POST(): Response {
  return methodNotAllowed('GET');
}
