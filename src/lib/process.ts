import { spawn } from 'node:child_process';

export interface ProcessResult {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  error: Error | null;
}

export interface RunProcessOptions {
  timeoutMs: number;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  maxOutputBytes?: number;
  onStdoutLine?: (line: string) => void;
  onStderrLine?: (line: string) => void;
}

function killTree(child: ReturnType<typeof spawn>): void {
  if (!child.pid) return;
  if (process.platform === 'win32') {
    try {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore'
      });
    } catch {
      child.kill('SIGKILL');
    }
    return;
  }
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      // Process already exited.
    }
  }
}

/**
 * Runs a trusted executable with an argument array. `shell` is always false;
 * user input is never interpolated into a command string.
 */
export function runProcess(
  command: string,
  args: string[],
  options: RunProcessOptions
): Promise<ProcessResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const maxOutput = options.maxOutputBytes ?? 512 * 1024;
    let stdout = '';
    let stderr = '';
    let stdoutBuffer = '';
    let stderrBuffer = '';
    let timedOut = false;
    let settled = false;
    let spawnError: Error | null = null;

    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      shell: false,
      windowsHide: true,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe']
    });

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
      // Never let a wedged child block a queue worker indefinitely.
      setTimeout(() => finish(null, null), 4_000).unref?.();
    }, options.timeoutMs);
    timer.unref?.();

    function append(current: string, chunk: string): string {
      const next = current + chunk;
      return next.length > maxOutput ? next.slice(next.length - maxOutput) : next;
    }

    function emitLines(
      chunk: string,
      buffer: string,
      callback?: (line: string) => void
    ): string {
      if (!callback) return buffer;
      const combined = buffer + chunk;
      const lines = combined.split(/\r?\n/);
      const remainder = lines.pop() ?? '';
      for (const line of lines) {
        if (line) callback(line);
      }
      return remainder.slice(-4096);
    }

    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');

    child.stdout?.on('data', (chunk: string) => {
      stdout = append(stdout, chunk);
      stdoutBuffer = emitLines(chunk, stdoutBuffer, options.onStdoutLine);
    });
    child.stderr?.on('data', (chunk: string) => {
      stderr = append(stderr, chunk);
      stderrBuffer = emitLines(chunk, stderrBuffer, options.onStderrLine);
    });

    child.on('error', (error) => {
      spawnError = error;
      finish(null, null);
    });

    child.on('close', (code, signal) => finish(code, signal));

    function finish(code: number | null, signal: NodeJS.Signals | null): void {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (stdoutBuffer && options.onStdoutLine) options.onStdoutLine(stdoutBuffer);
      if (stderrBuffer && options.onStderrLine) options.onStderrLine(stderrBuffer);
      resolve({
        exitCode: code,
        signal,
        timedOut,
        stdout,
        stderr,
        durationMs: Date.now() - startedAt,
        error: spawnError
      });
    }
  });
}
