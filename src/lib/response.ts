/**
 * Response mapping and error response builders for charging status API
 * Provides consistent error and success response formatting
 */

import {
  ErrorResponse,
  PostResponse,
  VehicleStatus,
  VehicleStatusResponse,
  FleetResponse,
  ValidationError,
} from './validation';

/**
 * Standard error codes for the API
 */
export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  BAD_REQUEST = 'BAD_REQUEST',
}

/**
 * Build a 400 Bad Request error response
 */
export function buildBadRequestError(message: string, details?: Record<string, unknown>): {
  statusCode: number;
  body: ErrorResponse;
} {
  return {
    statusCode: 400,
    body: {
      errorCode: ErrorCode.BAD_REQUEST,
      message,
      details,
    },
  };
}

/**
 * Build a 404 Not Found error response
 */
export function buildNotFoundError(message: string, details?: Record<string, unknown>): {
  statusCode: number;
  body: ErrorResponse;
} {
  return {
    statusCode: 404,
    body: {
      errorCode: ErrorCode.NOT_FOUND,
      message,
      details,
    },
  };
}

/**
 * Build a 500 Internal Server Error response
 */
export function buildInternalError(message: string, details?: Record<string, unknown>): {
  statusCode: number;
  body: ErrorResponse;
} {
  return {
    statusCode: 500,
    body: {
      errorCode: ErrorCode.INTERNAL_ERROR,
      message,
      details,
    },
  };
}

/**
 * Build a 401 Unauthorized error response
 */
export function buildUnauthorizedError(message: string, details?: Record<string, unknown>): {
  statusCode: number;
  body: ErrorResponse;
} {
  return {
    statusCode: 401,
    body: {
      errorCode: ErrorCode.UNAUTHORIZED,
      message,
      details,
    },
  };
}

/**
 * Build a validation error response (400)
 */
export function buildValidationError(
  message: string,
  errors: string[]
): {
  statusCode: number;
  body: ErrorResponse;
} {
  return {
    statusCode: 400,
    body: {
      errorCode: ErrorCode.VALIDATION_ERROR,
      message,
      details: { errors },
    },
  };
}

/**
 * Build a successful GET response (200) for a single vehicle
 */
export function buildGetResponse(status: VehicleStatus): {
  statusCode: number;
  body: VehicleStatusResponse;
} {
  return {
    statusCode: 200,
    body: {
      vehicleId: status.vehicleId,
      chargingState: status.chargingState,
      socPercent: status.socPercent,
      lastUpdated: status.lastUpdated,
      stale: status.stale || false,
      exerciseData: status.exerciseData,
    },
  };
}

/**
 * Build a successful GET response (200) for fleet query
 */
export function buildFleetResponse(
  vehicles: VehicleStatus[],
  pageSize: number,
  nextCursor?: string
): {
  statusCode: number;
  body: FleetResponse;
} {
  return {
    statusCode: 200,
    body: {
      vehicles: vehicles.map((v) => ({
        vehicleId: v.vehicleId,
        chargingState: v.chargingState,
        socPercent: v.socPercent,
        lastUpdated: v.lastUpdated,
        stale: v.stale || false,
        exerciseData: v.exerciseData,
      })),
      pageSize,
      ...(nextCursor && { nextCursor }),
    },
  };
}

/**
 * Build a successful POST response (200)
 */
export function buildPostResponse(vehicleId: string, lastUpdated: string): {
  statusCode: number;
  body: PostResponse;
} {
  return {
    statusCode: 200,
    body: {
      vehicleId,
      status: 'ok',
      lastUpdated,
    },
  };
}

/**
 * Convert a ValidationError to an API error response
 */
export function handleValidationError(error: ValidationError): {
  statusCode: number;
  body: ErrorResponse;
} {
  return buildValidationError(error.message, error.errors);
}

/**
 * Generic error handler that converts exceptions to API error responses
 */
export function handleError(error: unknown): {
  statusCode: number;
  body: ErrorResponse;
} {
  if (error instanceof ValidationError) {
    return handleValidationError(error);
  }

  if (error instanceof Error) {
    console.error('Unexpected error:', error.message);
    return buildInternalError('An unexpected error occurred. Please try again later.');
  }

  console.error('Unknown error:', error);
  return buildInternalError('An unexpected error occurred. Please try again later.');
}

/**
 * Lambda response wrapper
 * Converts status code and body to Lambda proxy response format
 */
export function lambdaResponse(statusCode: number, body: unknown): {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
} {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    },
    body: JSON.stringify(body),
  };
}
