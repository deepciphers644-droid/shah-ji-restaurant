import { ApiError } from '../utils/apiError.ts';

export function assertNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw ApiError.badRequest(`${fieldName} is required`, 'VALIDATION_ERROR');
  }
  return value.trim();
}
