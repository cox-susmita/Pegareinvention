import { RDSDataClient, ExecuteStatementCommand, ExecuteStatementCommandInput } from '@aws-sdk/client-rds-data';
import { logger } from './observability';

const rdsData = new RDSDataClient({ region: process.env.AWS_REGION });

interface ChargingStatusRow {
  vin_num: string;
  ev_charge_status: string;
  battery_level: number;
  estimated_time_to_full_minutes: number;
  notes?: string;
  updated_at?: string;
}

interface RDSQueryResult {
  success: boolean;
  data?: ChargingStatusRow;
  error?: string;
}

/**
 * Query the MyIVehicle_WorkOrder fact table for the latest charging status of a vehicle
 * Returns the most recent record for the given VIN
 */
export async function getChargingStatusFromRDS(vehicleId: string): Promise<RDSQueryResult> {
  const requestId = (Math.random() * 1e9).toString(36);
  
  try {
    // Validate environment variables
    if (!process.env.RDS_CLUSTER_ARN || !process.env.RDS_SECRET_ARN || !process.env.RDS_DB_NAME) {
      logger.warn('RDS configuration incomplete', {
        requestId,
        RDS_CLUSTER_ARN: !!process.env.RDS_CLUSTER_ARN,
        RDS_SECRET_ARN: !!process.env.RDS_SECRET_ARN,
        RDS_DB_NAME: !!process.env.RDS_DB_NAME
      });
      return { success: false, error: 'RDS not configured' };
    }

    // SQL query to fetch the latest charging status for a vehicle (VIN)
    // Orders by time_key DESC to get the most recent record
    const sql = `
      SELECT 
        vin_num,
        ev_charge_status,
        battery_level,
        estimated_time_to_full_minutes,
        notes,
        CAST(updated_at AS VARCHAR) as updated_at
      FROM MyIVehicle_WorkOrder
      WHERE vin_num = :vin_num
      ORDER BY time_key DESC
      LIMIT 1
    `;

    const input: ExecuteStatementCommandInput = {
      resourceArn: process.env.RDS_CLUSTER_ARN,
      secretArn: process.env.RDS_SECRET_ARN,
      database: process.env.RDS_DB_NAME,
      sql,
      parameters: [
        {
          name: 'vin_num',
          value: { stringValue: vehicleId }
        }
      ],
      includeResultMetadata: true
    };

    logger.info('Executing RDS query', {
      requestId,
      vehicleId,
      query: 'MyIVehicle_WorkOrder SELECT for vin_num'
    });

    const command = new ExecuteStatementCommand(input);
    const response = await rdsData.send(command);

    // Parse response records
    if (response.records && response.records.length > 0) {
      const record = response.records[0];
      const row = parseRDSRecord(record);

      logger.info('RDS query succeeded', {
        requestId,
        vehicleId,
        recordsReturned: response.records.length
      });

      return {
        success: true,
        data: row as ChargingStatusRow
      };
    }

    // No records found for this vehicle
    logger.info('No charging status found', {
      requestId,
      vehicleId
    });

    return {
      success: true,
      data: {
        vin_num: vehicleId,
        ev_charge_status: 'UNKNOWN',
        battery_level: 0,
        estimated_time_to_full_minutes: 0
      }
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.error('RDS query failed', err as Error, {
      requestId,
      vehicleId,
      errorMessage: errMsg
    });

    // Distinguish between timeout and other RDS errors
    if (errMsg.includes('timeout') || errMsg.includes('TimeoutError')) {
      return {
        success: false,
        error: 'Database query timeout - service temporarily unavailable'
      };
    }

    return {
      success: false,
      error: 'Failed to retrieve charging status'
    };
  }
}

/**
 * Record an exercise request in the RDS database
 * Inserts a new record into MyIVehicle_WorkOrder with the exercise details
 */
export async function recordExerciseInRDS(vehicleId: string, exerciseType: string, duration?: number): Promise<RDSQueryResult> {
  const requestId = (Math.random() * 1e9).toString(36);

  try {
    if (!process.env.RDS_CLUSTER_ARN || !process.env.RDS_SECRET_ARN || !process.env.RDS_DB_NAME) {
      logger.warn('RDS configuration incomplete', { requestId });
      return { success: false, error: 'RDS not configured' };
    }

    // SQL query to insert exercise record
    // In production, this would include proper workorder_key generation and timestamp
    const sql = `
      INSERT INTO MyIVehicle_WorkOrder (
        vin_num,
        ev_charge_status,
        battery_level,
        estimated_time_to_full_minutes,
        notes,
        time_key,
        updated_at
      ) VALUES (
        :vin_num,
        :ev_charge_status,
        :battery_level,
        :estimated_time_to_full_minutes,
        :notes,
        :time_key,
        NOW()
      )
      RETURNING vin_num, ev_charge_status, battery_level, estimated_time_to_full_minutes
    `;

    const input: ExecuteStatementCommandInput = {
      resourceArn: process.env.RDS_CLUSTER_ARN,
      secretArn: process.env.RDS_SECRET_ARN,
      database: process.env.RDS_DB_NAME,
      sql,
      parameters: [
        { name: 'vin_num', value: { stringValue: vehicleId } },
        { name: 'ev_charge_status', value: { stringValue: exerciseType } },
        { name: 'battery_level', value: { doubleValue: 0 } },
        { name: 'estimated_time_to_full_minutes', value: { longValue: duration || 0 } },
        { name: 'notes', value: { stringValue: `Exercise: ${exerciseType}` } },
        { name: 'time_key', value: { longValue: Math.floor(Date.now() / 1000) } }
      ],
      includeResultMetadata: true
    };

    logger.info('Recording exercise in RDS', {
      requestId,
      vehicleId,
      exerciseType
    });

    const command = new ExecuteStatementCommand(input);
    const response = await rdsData.send(command);

    if (response.records && response.records.length > 0) {
      logger.info('Exercise recorded successfully', {
        requestId,
        vehicleId,
        exerciseType
      });

      return {
        success: true,
        data: {
          vin_num: vehicleId,
          ev_charge_status: exerciseType,
          battery_level: 0,
          estimated_time_to_full_minutes: duration || 0
        }
      };
    }

    return {
      success: false,
      error: 'Failed to record exercise'
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.error('RDS insert failed', err as Error, {
      requestId,
      vehicleId,
      errorMessage: errMsg
    });

    return {
      success: false,
      error: 'Failed to record exercise'
    };
  }
}

/**
 * Parse RDS response record into a typed object
 * RDS returns records as arrays of field values with metadata
 */
function parseRDSRecord(record: any): Partial<ChargingStatusRow> {
  const fields = record || [];
  return {
    vin_num: fields[0]?.stringValue || '',
    ev_charge_status: fields[1]?.stringValue || 'UNKNOWN',
    battery_level: fields[2]?.doubleValue || 0,
    estimated_time_to_full_minutes: fields[3]?.longValue || 0,
    notes: fields[4]?.stringValue || '',
    updated_at: fields[5]?.stringValue || new Date().toISOString()
  };
}
