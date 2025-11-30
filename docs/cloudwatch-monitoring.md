# CloudWatch Monitoring Configuration

This document defines the CloudWatch alarms, metrics, and dashboards for the Pega EV Charging API Lambda backend.

## Architecture Overview

All Lambda functions emit structured logs and metrics to CloudWatch. The monitoring stack uses:
- **CloudWatch Logs**: Structured JSON logs from Lambda handlers (via observability module)
- **CloudWatch Metrics**: Custom metrics for latency, error counts, and success rates
- **CloudWatch Alarms**: Automated alerts on error thresholds and performance degradation
- **CloudWatch Dashboard**: Optional centralized visualization

## Alarms Configuration

### 1. Lambda Error Rate Alarm

**Purpose**: Alert when function error rate exceeds 5% threshold.

**Metric**: `AWS/Lambda` → `Errors` (count)

**Configuration**:
```yaml
AlarmName: pega-ev-charging-api-error-rate
MetricName: Errors
Namespace: AWS/Lambda
Statistic: Sum
Period: 300 (5 minutes)
EvaluationPeriods: 2
Threshold: 5 errors per 5-minute period
ComparisonOperator: GreaterThanOrEqualToThreshold
AlarmActions:
  - SNS Topic: arn:aws:sns:us-east-1:ACCOUNT:pega-ev-charging-alerts
```

**Escalation**: 
- Alert SNS subscribers (DevOps, SRE team)
- Log alarm event to CloudWatch Logs for audit trail
- Trigger Lambda function to begin incident investigation

### 2. Lambda Latency (p99) Alarm

**Purpose**: Alert when request latency exceeds 1000ms (1 second) at p99 percentile.

**Metric**: `AWS/Lambda` → `Duration` (ms)

**Configuration**:
```yaml
AlarmName: pega-ev-charging-api-high-latency
MetricName: Duration
Namespace: AWS/Lambda
Statistic: p99 (99th percentile)
Period: 300 (5 minutes)
EvaluationPeriods: 3
Threshold: 1000 (milliseconds)
ComparisonOperator: GreaterThanThreshold
AlarmActions:
  - SNS Topic: arn:aws:sns:us-east-1:ACCOUNT:pega-ev-charging-alerts
```

**Escalation**:
- Check RDS Aurora performance metrics
- Verify AppConfig fetch latency
- Analyze CloudWatch Logs for slow queries
- Consider scaling Lambda concurrency/memory

### 3. Lambda Invocation Count Alarm (Optional)

**Purpose**: Track invocation volume for capacity planning and cost analysis.

**Metric**: `AWS/Lambda` → `Invocations` (count)

**Configuration**:
```yaml
AlarmName: pega-ev-charging-api-high-volume
MetricName: Invocations
Namespace: AWS/Lambda
Statistic: Sum
Period: 300 (5 minutes)
Threshold: 10000 invocations per 5-minute period (threshold for alerting on unusual spikes)
ComparisonOperator: GreaterThanThreshold
TreatMissingData: notBreaching
```

**Escalation**:
- Review API Gateway request patterns
- Check for traffic spikes (legitimate or attack)
- Verify Lambda concurrent execution limit not exceeded

### 4. RDS Aurora Performance Alarms

**Purpose**: Monitor database health and connectivity.

**Configuration**:
```yaml
# CPU Utilization
AlarmName: pega-ev-charging-rds-high-cpu
MetricName: CPUUtilization
Namespace: AWS/RDS
Threshold: 80%
Period: 300
EvaluationPeriods: 2
ComparisonOperator: GreaterThanThreshold

# Database Connections
AlarmName: pega-ev-charging-rds-connection-count
MetricName: DatabaseConnections
Namespace: AWS/RDS
Threshold: 80% of max_connections
Period: 300
ComparisonOperator: GreaterThanThreshold

# Read Latency
AlarmName: pega-ev-charging-rds-read-latency
MetricName: ReadLatency
Namespace: AWS/RDS
Threshold: 100 (milliseconds)
Period: 300
ComparisonOperator: GreaterThanThreshold
```

### 5. API Gateway Alarms

**Purpose**: Monitor API endpoint availability and performance.

**Configuration**:
```yaml
# 4XX Errors (Client errors)
AlarmName: pega-ev-charging-api-4xx-errors
MetricName: 4XXError
Namespace: AWS/ApiGateway
Statistic: Sum
Period: 300
Threshold: 100 (errors per 5 minutes)
ComparisonOperator: GreaterThanThreshold

# 5XX Errors (Server errors)
AlarmName: pega-ev-charging-api-5xx-errors
MetricName: 5XXError
Namespace: AWS/ApiGateway
Statistic: Sum
Period: 300
Threshold: 10 (errors per 5 minutes)
ComparisonOperator: GreaterThanThreshold

# Latency (backend response time)
AlarmName: pega-ev-charging-api-backend-latency
MetricName: IntegrationLatency
Namespace: AWS/ApiGateway
Statistic: Average
Period: 300
Threshold: 500 (milliseconds)
ComparisonOperator: GreaterThanThreshold
```

## CloudWatch Dashboard

Create a centralized dashboard for operational visibility:

```json
{
  "widgets": [
    {
      "type": "metric",
      "properties": {
        "metrics": [
          ["AWS/Lambda", "Invocations", {"stat": "Sum"}],
          ["AWS/Lambda", "Errors", {"stat": "Sum"}],
          ["AWS/Lambda", "Duration", {"stat": ["p50", "p99"]}],
          ["AWS/Lambda", "ConcurrentExecutions", {"stat": "Maximum"}]
        ],
        "period": 300,
        "stat": "Average",
        "region": "us-east-1",
        "title": "Lambda Performance"
      }
    },
    {
      "type": "metric",
      "properties": {
        "metrics": [
          ["AWS/ApiGateway", "Count", {"stat": "Sum"}],
          ["AWS/ApiGateway", "4XXError", {"stat": "Sum"}],
          ["AWS/ApiGateway", "5XXError", {"stat": "Sum"}],
          ["AWS/ApiGateway", "Latency", {"stat": ["Average", "p99"]}]
        ],
        "period": 300,
        "title": "API Gateway Health"
      }
    },
    {
      "type": "metric",
      "properties": {
        "metrics": [
          ["AWS/RDS", "CPUUtilization"],
          ["AWS/RDS", "DatabaseConnections"],
          ["AWS/RDS", "ReadLatency"],
          ["AWS/RDS", "WriteLatency"]
        ],
        "period": 300,
        "title": "RDS Aurora Database"
      }
    },
    {
      "type": "log",
      "properties": {
        "query": "fields @timestamp, @message, @duration | stats count() by bin(5m)",
        "region": "us-east-1",
        "title": "Request Volume (Last 24h)"
      }
    },
    {
      "type": "log",
      "properties": {
        "query": "fields @timestamp, @message, error_type | filter error_type != null | stats count() as error_count by error_type",
        "region": "us-east-1",
        "title": "Error Analysis"
      }
    }
  ]
}
```

## Custom Metrics

The application emits custom metrics via CloudWatch PutMetric API:

### Latency Metrics
```typescript
// In observability.ts → metrics.recordLatency()
{
  Namespace: 'pega-ev-charging',
  MetricName: 'HandlerLatency',
  Value: duration_ms,
  Unit: 'Milliseconds',
  Dimensions: [
    { Name: 'Operation', Value: 'getChargingStatus' | 'postExercise' },
    { Name: 'Environment', Value: process.env.STAGE }
  ]
}
```

### Business Metrics
```typescript
{
  Namespace: 'pega-ev-charging',
  MetricName: 'ChargingStatusQueriesSuccessful',
  Value: 1,
  Unit: 'Count',
  Dimensions: [
    { Name: 'Operation', Value: 'getChargingStatus' },
    { Name: 'Result', Value: 'SUCCESS' | 'NOT_FOUND' }
  ]
}
```

## Log Insights Queries

### Error Frequency (Last 24h)
```
fields @timestamp, @message, error, requestId
| filter error != null
| stats count() as error_count by error
| sort error_count desc
```

### Slowest Requests
```
fields @timestamp, @duration, operation, vehicleId
| filter @duration > 500
| stats count() as slow_request_count, avg(@duration) as avg_latency by operation
| sort slow_request_count desc
```

### Authorization Failures
```
fields @timestamp, @message, principalId, path
| filter @message like /Token validation failed|unauthorized/
| stats count() as auth_failures by principalId
```

### RDS Query Performance
```
fields @timestamp, @duration, sql_query
| filter @message like /RDS query/
| stats count() as query_count, pct(@duration, 50) as p50, pct(@duration, 99) as p99 by sql_query
```

## Notification Channels

### SNS Topic: `pega-ev-charging-alerts`
Subscribers:
- DevOps Team Slack Channel: `#ev-charging-platform`
- SRE On-Call PagerDuty Integration
- Email: `ev-charging-alerts@pega.com`

### Escalation Procedures

**Severity Levels**:

| Level | Trigger | Action | SLA |
|-------|---------|--------|-----|
| Critical | Error rate > 25% OR p99 latency > 5s | Immediate page | 15 min response |
| High | Error rate > 10% OR p99 latency > 2s | Alert ops team | 30 min response |
| Medium | Error rate > 5% OR p99 latency > 1s | Notify engineers | 1 hour response |
| Low | Informational metrics (volume, patterns) | Log to dashboard | No SLA |

## Implementation Checklist

- [ ] Create SNS topic for alerts: `pega-ev-charging-alerts`
- [ ] Configure SNS subscriptions (Slack, PagerDuty, Email)
- [ ] Create CloudWatch Alarms (all 5 defined above)
- [ ] Deploy CloudWatch Dashboard via CloudFormation
- [ ] Add custom metrics to observability.ts → metrics module
- [ ] Configure Log Insights retention policy (default: 30 days)
- [ ] Set up log aggregation for cross-region monitoring (if multi-region)
- [ ] Document runbook procedures for each alarm
- [ ] Train on-call team on alert response procedures
- [ ] Test alarm notifications in staging environment

## Cost Estimation

CloudWatch pricing (per month, us-east-1):
- **Logs**: $0.50 per GB ingested + $0.03 per GB stored
- **Metrics**: $0.30 per custom metric
- **Alarms**: $0.10 per alarm
- **Dashboards**: $3 per dashboard per month

Estimated cost for this configuration:
- ~50 GB logs/month (estimated) = $25
- 5 custom metrics = $1.50
- 5 alarms = $0.50
- 1 dashboard = $3
- **Total**: ~$30/month

## References

- [AWS CloudWatch Metrics](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/working_with_metrics.html)
- [AWS Lambda Monitoring](https://docs.aws.amazon.com/lambda/latest/dg/monitoring-functions.html)
- [CloudWatch Alarms Best Practices](https://docs.aws.amazon.com/AmazonCloudWatch/latest/events/Best-Practice-Recommended-Alarms-AWS-Services.html)
- [RDS Performance Insights](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PerfInsights.html)
