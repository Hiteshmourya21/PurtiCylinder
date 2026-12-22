import { randomUUID } from 'node:crypto';
import * as path from 'node:path';
import { scrub } from './scrub';

const HOUR_MS = 60 * 60 * 1000;
/** The free plan takes 5,000 a month. One broken page must not use them up. */
const MAX_PER_HOUR = 20;

export interface ErrorReport {
  /** What was being done, as the log says it. */
  message?: string;
  stack?: string;
  /** The class that logged it. */
  context?: string;
}

/** The parts of `https://<key>@<host>/<project>`. Null when it isn't one. */
export function parseDsn(dsn: string | undefined): { url: string; key: string } | null {
  const [, protocol, key, host, project] =
    /^(https?):\/\/(\w+)@([^/]+)\/(\d+)$/.exec(dsn?.trim() ?? '') ?? [];
  return project ? { url: `${protocol}://${host}/api/${project}/envelope/`, key } : null;
}

function parseFrames(stack: string) {
  const frames = [
    ...stack.matchAll(/^\s+at (?:(.*?) \()?((?:file:\/\/|node:|\/|[A-Z]:\\).*?):(\d+):(\d+)\)?$/gm),
  ];
  // Sentry wants the newest call last.
  return frames.reverse().map(([, name, file, line, column]) => ({
    function: name ?? '<anonymous>',
    filename: path.isAbsolute(file) ? path.relative(process.cwd(), file) : file,
    lineno: Number(line),
    colno: Number(column),
    in_app: !/node_modules|^node:/.test(file),
  }));
}

/** Only what helps to fix the bug: no request, no user, no address. */
export function buildEvent({ message, stack, context }: ErrorReport) {
  const [, type, value] = /^(?:Uncaught )?(\w+): ([\s\S]*?)\n\s+at /.exec(stack ?? '') ?? [];
  return {
    event_id: randomUUID().replace(/-/g, ''),
    timestamp: Date.now() / 1000,
    platform: 'node',
    level: 'error',
    logger: context,
    environment: process.env.NODE_ENV ?? 'development',
    release: process.env.RENDER_GIT_COMMIT,
    message: message ? { formatted: scrub(message) } : undefined,
    exception: stack
      ? {
          values: [
            {
              type: type ?? 'Error',
              value: scrub(value ?? message ?? 'Unknown error'),
              stacktrace: { frames: parseFrames(stack) },
            },
          ],
        }
      : undefined,
  };
}

/**
 * Sends errors to Sentry with one plain request, like BrevoMailProvider does
 * for mail. The Sentry SDK would record requests by itself, with the personal
 * data in them, and use memory the free server doesn't have.
 */
export class SentryReporter {
  private hourStart = 0;
  private sent = new Set<string>();

  constructor(private readonly target: { url: string; key: string }) {}

  /** Never throws and never logs an error: that would report itself. */
  report(report: ErrorReport, now = Date.now()): void {
    if (now - this.hourStart > HOUR_MS) {
      this.hourStart = now;
      this.sent.clear();
    }
    // The same error once an hour is enough to see it.
    const event = buildEvent(report);
    const problem = event.exception?.values[0];
    // The value counts too: every database error starts at the same line of the driver.
    const same = problem
      ? [problem.type, problem.value, problem.stacktrace.frames.at(-1)?.lineno].join('|')
      : `${event.message?.formatted}`;
    if (this.sent.has(same) || this.sent.size >= MAX_PER_HOUR) return;
    this.sent.add(same);

    const body = [
      { event_id: event.event_id, sent_at: new Date(now).toISOString() },
      { type: 'event' },
      event,
    ];
    fetch(this.target.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=cylinderkhata/1.0, sentry_key=${this.target.key}`,
      },
      body: body.map((part) => JSON.stringify(part)).join('\n'),
      signal: AbortSignal.timeout(10_000),
    }).catch((error: Error) => console.warn(`Could not report an error: ${error.message}`));
  }
}
