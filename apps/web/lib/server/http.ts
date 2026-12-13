import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function handleRouteError(err: unknown, path?: string) {
  if (err instanceof HttpError) {
    return NextResponse.json(
      {
        statusCode: err.status,
        error: err.name,
        message: err.message,
        path,
        timestamp: new Date().toISOString(),
      },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        statusCode: 400,
        error: 'Validation Error',
        message: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`),
        path,
        timestamp: new Date().toISOString(),
      },
      { status: 400 },
    );
  }
  console.error('Unhandled API route error:', err);
  return NextResponse.json(
    {
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'An unexpected internal error occurred',
      path,
      timestamp: new Date().toISOString(),
    },
    { status: 500 },
  );
}
