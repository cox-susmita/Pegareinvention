// Observability utilities: structured logging, metrics, tracing

import { CloudWatchClient, PutMetricDataCommand, PutMetricDataCommandInput } from '@aws-sdk/client-cloudwatch';

const cloudwatch = new CloudWatchClient({ region: process.env.AWS_REGION });

export interface LogContext {
  requestId?: string;
  vehicleId?: string;
  traceId?: string;
  [key: string]: any;
}

/**
 * Structured logger for Lambda
 * Outputs JSON to facilitate CloudWatch Insights queries
 */
export const logger = {
  info: (message: string, context?: LogContext) => {
    console.log(JSON.stringify({ level: 'INFO', message, ...context }));
  },
  warn: (message: string, context?: LogContext) => {
    console.warn(JSON.stringify({ level: 'WARN', message, ...context }));
  },
  error: (message: string, error?: Error, context?: LogContext) => {
    console.error(
      JSON.stringify({
        level: 'ERROR',
        message,
        errorMessage: error?.message,
        errorStack: error?.stack,
        ...context,
      })
    );
  },
  debug: (message: string, context?: LogContext) => {
    console.log(JSON.stringify({ level: 'DEBUG', message, ...context }));
  },
};

/**
 * CloudWatch Metrics client
 * Sends custom metrics to CloudWatch for dashboards and alarms
 */
export const metrics = {
  /**
   * Record operation latency to CloudWatch
   */
  recordLatency: async (operation: string, durationMs: number, context?: LogContext) => {
    try {
      const params: PutMetricDataCommandInput = {
        Namespace: 'pega-ev-charging',
        MetricData: [
          {
            MetricName: 'OperationLatency',
            Value: durationMs,
            Unit: 'Milliseconds',
            Timestamp: new Date(),
            Dimensions: [
              {
                Name: 'Operation',
                Value: operation,
              },
              {
                Name: 'Environment',
                Value: process.env.STAGE || 'dev',
              },
            ],
          },
        ],
      };

      await cloudwatch.send(new PutMetricDataCommand(params));
      logger.debug(`Latency metric recorded: ${operation} - ${durationMs}ms`);
    } catch (err) {
      logger.warn('Failed to record latency metric', { operation, error: (err as Error).message });
    }
  },

  /**
   * Record operation error to CloudWatch
   */
  recordError: async (operation: string, errorType: string, context?: LogContext) => {
    try {
      const params: PutMetricDataCommandInput = {
        Namespace: 'pega-ev-charging',
        MetricData: [
          {
            MetricName: 'OperationErrors',
            Value: 1,
            Unit: 'Count',
            Timestamp: new Date(),
            Dimensions: [
              {
                Name: 'Operation',
                Value: operation,
              },
              {
                Name: 'ErrorType',
                Value: errorType,
              },
              {
                Name: 'Environment',
                Value: process.env.STAGE || 'dev',
              },
            ],
          },
        ],
      };

      await cloudwatch.send(new PutMetricDataCommand(params));
      logger.debug(`Error metric recorded: ${operation} - ${errorType}`);
    } catch (err) {
      logger.warn('Failed to record error metric', { operation, error: (err as Error).message });
    }
  },

  /**
   * Record operation success to CloudWatch
   */
  recordSuccess: async (operation: string, context?: LogContext) => {
    try {
      const params: PutMetricDataCommandInput = {
        Namespace: 'pega-ev-charging',
        MetricData: [
          {
            MetricName: 'OperationSuccess',
            Value: 1,
            Unit: 'Count',
            Timestamp: new Date(),
            Dimensions: [
              {
                Name: 'Operation',
                Value: operation,
              },
              {
                Name: 'Environment',
                Value: process.env.STAGE || 'dev',
              },
            ],
          },
        ],
      };

      await cloudwatch.send(new PutMetricDataCommand(params));
      logger.debug(`Success metric recorded: ${operation}`);
    } catch (err) {
      logger.warn('Failed to record success metric', { operation, error: (err as Error).message });
    }
  },

  /**
   * Record business metric (e.g., vehicle queries, exercises)
   */
  recordBusinessMetric: async (metricName: string, value: number, unit: string = 'Count', dimensions?: Record<string, string>) => {
    try {
      const dimensionArray = [
        {
          Name: 'Environment',
          Value: process.env.STAGE || 'dev',
        },
      ];

      if (dimensions) {
        Object.entries(dimensions).forEach(([key, val]) => {
          dimensionArray.push({ Name: key, Value: val });
        });
      }

      const params: PutMetricDataCommandInput = {
        Namespace: 'pega-ev-charging',
        MetricData: [
          {
            MetricName: metricName,
            Value: value,
            Unit: unit as any,
            Timestamp: new Date(),
            Dimensions: dimensionArray,
          },
        ],
      };

      await cloudwatch.send(new PutMetricDataCommand(params));
      logger.debug(`Business metric recorded: ${metricName} = ${value}`);
    } catch (err) {
      logger.warn('Failed to record business metric', { metricName, error: (err as Error).message });
    }
  },
};

/**
 * Placeholder for distributed tracing
 * TODO: Implement using AWS X-Ray
 */
export const tracing = {
  captureAsyncFunc: async <T>(
    name: string,
    fn: () => Promise<T>
  ): Promise<T> => {
    // TODO: Wrap with X-Ray segment
    return fn();
  },
};
