type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogFields {
  [key: string]: string | number | boolean | null | undefined;
}

function write(level: LogLevel, event: string, fields: LogFields = {}): void {
  const line = JSON.stringify({
    level,
    event,
    at: new Date().toISOString(),
    ...fields
  });

  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  debug(event: string, fields?: LogFields) {
    if (process.env.NODE_ENV !== 'production') write('debug', event, fields);
  },
  info(event: string, fields?: LogFields) {
    write('info', event, fields);
  },
  warn(event: string, fields?: LogFields) {
    write('warn', event, fields);
  },
  error(event: string, fields?: LogFields) {
    write('error', event, fields);
  }
};
