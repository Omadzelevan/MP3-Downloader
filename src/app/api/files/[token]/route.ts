import { Readable } from 'node:stream';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { FILE_TOKEN_RE } from '@/lib/constants';
import { getEnv } from '@/lib/env';
import {
  contentDisposition,
  createFileReadStream,
  getActiveFile
} from '@/lib/storage';
import { methodNotAllowed } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function goneMessage(): string {
  return `This download has expired or was removed. Files are automatically deleted ${getEnv().fileTtlMinutes} minutes after they are created.`;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { token: string } }
): Promise<Response> {
  if (!FILE_TOKEN_RE.test(params.token)) {
    return new NextResponse('Download not found.', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  const active = await getActiveFile(params.token);
  if (!active) {
    return new NextResponse(goneMessage(), {
      status: 410,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  const stream = createFileReadStream(active.filePath);
  const webStream = Readable.toWeb(stream) as unknown as BodyInit;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      'Content-Type': active.record.contentType,
      'Content-Length': String(active.sizeBytes),
      'Content-Disposition': contentDisposition(active.record.filename),
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'X-Download-Options': 'noopen',
      'Content-Security-Policy': "default-src 'none'; sandbox"
    }
  });
}

export function POST(): Response {
  return methodNotAllowed('GET');
}
