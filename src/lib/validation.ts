/**
 * Validation schemas and type definitions for charging status API
 * Supports GET and POST requests with proper TypeScript types
 */

export enum ChargingState {
  Charging = 'Charging',
  Idle = 'Idle',
  Complete = 'Complete',
  Error = 'Error',
}

export interface ExerciseData {
  distanceMeters?: number;
  durationSeconds?: number;
  lastExerciseAt?: string; // ISO8601
}

export interface VehicleStatus {
  vehicleId: string;
  chargingState: ChargingState;
  socPercent: number;
  lastUpdated: string; // ISO8601
  stale?: boolean;
  exerciseData?: ExerciseData;
}

export interface GetChargingStatusRequest {
  vehicleId?: string;
  fleet?: boolean;
  pageSize?: number;
  cursor?: string;
}

export interface PostChargingStatusRequest {
  vehicleId: string;
  chargingState: ChargingState;
  socPercent: number;
  exerciseData?: ExerciseData;
  timestamp?: string; // ISO8601, optional (defaults to now)
}

export interface VehicleStatusResponse {
  vehicleId: string;
  chargingState: ChargingState;
  socPercent: number;
  lastUpdated: string;
  stale?: boolean;
  exerciseData?: ExerciseData;
}

export interface PostResponse {
  vehicleId: string;
  status: 'ok';
  lastUpdated: string;
}

export interface FleetResponse {
  vehicles: VehicleStatus[];
  pageSize: number;
  cursor?: string;
  nextCursor?: string;
}

export interface ErrorResponse {
  errorCode: string;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Validate GET request query parameters
 */
export function validateGetRequest(query: Record<string, unknown>): GetChargingStatusRequest {
  const errors: string[] = [];

  const vehicleId = query.vehicleId ? String(query.vehicleId) : undefined;
  const fleet = query.fleet === 'true' || query.fleet === true;

  if (!vehicleId && !fleet) {
    errors.push('Must provide either vehicleId or fleet=true');
  }

  if (vehicleId && fleet) {
    errors.push('Cannot provide both vehicleId and fleet=true');
  }

  if (vehicleId && vehicleId.length === 0) {
    errors.push('vehicleId must not be empty');
  }

  const pageSize = query.pageSize ? parseInt(String(query.pageSize), 10) : 50;
  if (isNaN(pageSize) || pageSize < 1 || pageSize > 1000) {
    errors.push('pageSize must be a number between 1 and 1000');
  }

  const cursor = query.cursor ? String(query.cursor) : undefined;

  if (errors.length > 0) {
    throw new ValidationError('Invalid GET request parameters', errors);
  }

  return {
    vehicleId,
    fleet,
    pageSize,
    cursor,
  };
}

/**
 * Validate POST request body
 */
export function validatePostRequest(body: unknown): PostChargingStatusRequest {
  const errors: string[] = [];

  if (!body || typeof body !== 'object') {
    errors.push('Request body must be a valid JSON object');
  }

  const obj = body as Record<string, unknown>;

  // Required fields
  if (!obj.vehicleId || typeof obj.vehicleId !== 'string') {
    errors.push('vehicleId is required and must be a string');
  }

  if (!obj.vehicleId || (obj.vehicleId as string).length === 0) {
    errors.push('vehicleId must not be empty');
  }

  if (!obj.chargingState || typeof obj.chargingState !== 'string') {
    errors.push('chargingState is required and must be a string');
  }

  const validStates = Object.values(ChargingState);
  if (obj.chargingState && !validStates.includes(obj.chargingState as ChargingState)) {
    errors.push(
      `chargingState must be one of: ${validStates.join(', ')}. Received: ${obj.chargingState}`
    );
  }

  if (typeof obj.socPercent !== 'number') {
    errors.push('socPercent is required and must be a number');
  }

  if (obj.socPercent !== undefined && typeof obj.socPercent === 'number' && (obj.socPercent < 0 || obj.socPercent > 100)) {
    errors.push('socPercent must be between 0 and 100');
  }

  // Optional exercise data
  if (obj.exerciseData !== undefined && obj.exerciseData !== null) {
    if (typeof obj.exerciseData !== 'object') {
      errors.push('exerciseData must be an object if provided');
    } else {
      const exercise = obj.exerciseData as Record<string, unknown>;
      if (exercise.distanceMeters !== undefined && typeof exercise.distanceMeters !== 'number') {
        errors.push('exerciseData.distanceMeters must be a number if provided');
      }
      if (exercise.durationSeconds !== undefined && typeof exercise.durationSeconds !== 'number') {
        errors.push('exerciseData.durationSeconds must be a number if provided');
      }
      if (exercise.lastExerciseAt !== undefined && typeof exercise.lastExerciseAt !== 'string') {
        errors.push('exerciseData.lastExerciseAt must be a string (ISO8601) if provided');
      }
    }
  }

  // Optional timestamp
  if (obj.timestamp !== undefined && typeof obj.timestamp !== 'string') {
    errors.push('timestamp must be a string (ISO8601) if provided');
  }

  if (errors.length > 0) {
    throw new ValidationError('Invalid POST request body', errors);
  }

  return {
    vehicleId: obj.vehicleId as string,
    chargingState: obj.chargingState as ChargingState,
    socPercent: obj.socPercent as number,
    exerciseData: (obj.exerciseData as ExerciseData) || undefined,
    timestamp: (obj.timestamp as string) || undefined,
  };
}

/**
 * Custom validation error for API responses
 */
export class ValidationError extends Error {
  constructor(
    public message: string,
    public errors: string[]
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}
