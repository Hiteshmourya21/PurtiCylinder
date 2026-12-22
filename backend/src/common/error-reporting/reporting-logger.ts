import { ConsoleLogger } from '@nestjs/common';
import { SentryReporter } from './sentry-reporter';

const isStack = (value: unknown): value is string => typeof value === 'string' && /\n\s+at /.test(value);

/** The normal log. Every `logger.error()`, in a request or a scheduled job, is also reported. */
export class ReportingLogger extends ConsoleLogger {
  constructor(private readonly reporter: SentryReporter) {
    super();
  }

  // Nest calls this with (message, stack?, context?), each of them optional.
  error(message: unknown, ...params: unknown[]): void {
    super.error(message, ...(params as [string?, string?]));
    const texts = params.filter((param): param is string => typeof param === 'string');
    this.reporter.report({
      message: isStack(message) ? undefined : message instanceof Error ? message.message : String(message),
      stack: [message, ...params, message instanceof Error ? message.stack : null].find(isStack),
      context: texts.filter((text) => !isStack(text)).at(-1),
    });
  }
}
