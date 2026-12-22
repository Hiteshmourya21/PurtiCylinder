import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';

// Normalizes every error response to { success, code, message, errors? } so the
// frontend always has a stable shape to translate/display, regardless of
// whether the error came from a guard, a DTO validation failure, or a thrown
// domain exception.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionsFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'object' && body !== null && 'code' in body) {
        response.status(status).json(body);
        return;
      }

      if (status === HttpStatus.TOO_MANY_REQUESTS) {
        response.status(status).json({
          success: false,
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many tries. Wait a few minutes, then try again.',
        });
        return;
      }

      // Validation pipe / built-in Nest exceptions land here.
      const message =
        typeof body === 'object' && body !== null && 'message' in (body as Record<string, unknown>)
          ? (body as { message: string | string[] }).message
          : exception.message;
      const errors = Array.isArray(message) ? message : undefined;

      response.status(status).json({
        success: false,
        code: Array.isArray(message) ? 'VALIDATION_ERROR' : `HTTP_${status}`,
        message: Array.isArray(message) ? 'Validation failed' : message,
        errors,
      });
      return;
    }

    this.logger.error(exception instanceof Error ? exception.stack : exception);
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again.',
    });
  }
}
