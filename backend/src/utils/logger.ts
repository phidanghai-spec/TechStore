type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

function formatArgs(args: unknown[]): string {
  return args
    .map((arg) => {
      if (arg instanceof Error) {
        return arg.stack || arg.message;
      }
      if (typeof arg === 'string') {
        return arg;
      }
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ');
}

function writeLog(level: LogLevel, args: unknown[]): void {
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] [${level}] ${formatArgs(args)}\n`;
  if (level === 'ERROR' || level === 'WARN') {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}

export const logger = {
  info(...args: unknown[]): void {
    writeLog('INFO', args);
  },
  warn(...args: unknown[]): void {
    writeLog('WARN', args);
  },
  error(...args: unknown[]): void {
    writeLog('ERROR', args);
  },
  debug(...args: unknown[]): void {
    if (process.env.NODE_ENV !== 'production') {
      writeLog('DEBUG', args);
    }
  },
};
