import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AppError } from './app-error';

type HttpExceptionResponseBody = Record<string, unknown>;

function isResponseBody(value: unknown): value is HttpExceptionResponseBody {
  return typeof value === 'object' && value !== null;
}

function getHttpExceptionMessage(
  response: string | object,
  fallback: string,
): string {
  if (typeof response === 'string') {
    return response;
  }

  if (!isResponseBody(response)) {
    return fallback;
  }

  return typeof response.message === 'string' ? response.message : fallback;
}

function getHttpExceptionDetails(
  response: string | object,
): HttpExceptionResponseBody | null {
  return isResponseBody(response) ? response : null;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    const requestId = req.requestId;

    if (exception instanceof AppError) {
      res.status(exception.statusCode).json({
        statusCode: exception.statusCode,
        error: exception.code,
        message: exception.message,
        details: exception.details ?? null,
        path: req.path,
        requestId,
      });
      return;
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const response = exception.getResponse();

      res.status(statusCode).json({
        statusCode,
        error: 'HTTP_ERROR',
        message: getHttpExceptionMessage(response, exception.message),
        details: getHttpExceptionDetails(response),
        path: req.path,
        requestId,
      });
      return;
    }

    console.error(
      JSON.stringify({
        level: 'error',
        message: 'unhandled_exception',
        requestId,
        error:
          exception instanceof Error ? exception.message : String(exception),
      }),
    );

    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: 500,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Unexpected server error',
      details: null,
      path: req.path,
      requestId,
    });
  }
}
