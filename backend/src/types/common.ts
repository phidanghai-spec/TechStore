import { Prisma } from '@prisma/client';

export interface HttpError extends Error {
  status?: number;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export function isPrismaKnownError(
  error: unknown,
  code?: string
): error is Prisma.PrismaClientKnownRequestError {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }
  return code ? error.code === code : true;
}
