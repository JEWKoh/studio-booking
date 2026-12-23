import type { AlternativeSession, Quote } from './generated';

/** Error codes of SPEC.md 5.3. Clients branch on the code only, never on the message. */
export const SERVER_CODES = [
  'E_VALIDATION', 'E_MALFORMED_JSON', 'E_DISCOUNT_INVALID', 'E_NOT_FOUND', 'E_METHOD_NOT_ALLOWED', 'E_SESSION_FULL',
  'E_PRICE_CHANGED', 'E_IDEMPOTENCY_CONFLICT', 'E_STATE_CONFLICT', 'E_SESSION_CLOSED', 'E_VERSION_CONFLICT',
  'E_PAYLOAD_TOO_LARGE', 'E_UNSUPPORTED_MEDIA_TYPE', 'E_PRECONDITION_REQUIRED', 'E_RATE_LIMIT', 'E_INTERNAL', 'E_BUSY',
] as const;
export type ServerErrorCode = (typeof SERVER_CODES)[number];

/** Codes the server never sends (SPEC.md 5.3). */
export type ClientErrorCode = 'E_NETWORK' | 'E_TIMEOUT' | 'E_OFFLINE' | 'E_BAD_RESPONSE' | 'E_DRAFT_INVALID';
export type ErrorCode = ServerErrorCode | ClientErrorCode;

export interface FieldError {
  field: string;
  code: string;
  message: string;
}

export const CLIENT_MESSAGES: Record<ClientErrorCode, string> = {
  E_NETWORK: 'We could not reach the studio system. Check your connection and try again.',
  E_TIMEOUT: 'The studio system took too long to answer. Please try again.',
  E_OFFLINE: 'You are offline. Check your connection and try again.',
  E_BAD_RESPONSE: 'The server answer could not be used.',
  E_DRAFT_INVALID: 'Your saved booking could not be used and was removed.',
};

/** A failed call of the BookingApi. The message is fixed text from the server or from this file, never raw input. E_PRICE_CHANGED carries the new quote, E_SESSION_FULL the alternatives. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status = 0,
    message?: string,
    readonly errors: readonly FieldError[] = [],
    readonly retryAfter: number | null = null,
    readonly quote: Quote | null = null,
    readonly alternatives: readonly AlternativeSession[] = [],
  ) {
    super(message ?? (code in CLIENT_MESSAGES ? CLIENT_MESSAGES[code as ClientErrorCode] : code));
    this.name = 'ApiError';
  }
}

export const badResponse = (status = 0): ApiError => new ApiError('E_BAD_RESPONSE', status);
