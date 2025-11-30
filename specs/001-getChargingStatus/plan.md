# API: Get Charging Status & Exercise

This document defines the API endpoints for retrieving EV charging status and
submitting exercise (diagnostic/test) data for a vehicle parked in the Action
facility warehouse.

Base path: `/charging`

## Endpoints

### GET /charging/status
- Purpose: Retrieve the current charging state of a specified vehicle.
- Method: GET
- Query parameters:
  - `vehicleId` (string) — required to get vehicle-specific status.
- Headers:
  - `Authorization: Bearer <token>` (recommended for protected deployments)
  - `Accept: application/json`
- Response (200):
```json
{
  "vehicleId": "string",
  "status": "charging|idle|error|complete",
  "plugged": true,
  "batteryLevel": 82,
  "estimatedTimeToFullMinutes": 45,
  "lastUpdated": "2025-11-27T12:00:00Z"
}
```
- Errors:
  - 400: missing `vehicleId`
  - 401: unauthorized
  - 404: vehicle not found

### POST /charging/exercise
- Purpose: Submit an "exercise" command or data payload for a parked vehicle.
- Method: POST
- Body (application/json):
```json
{
  "vehicleId": "string",
  "exerciseType": "battery-cycling|diagnostic|move-to-chip",
  "params": {"optional": "values"}
}
```
- Headers:
  - `Authorization: Bearer <token>`
  - `Content-Type: application/json`
- Responses:
  - 202 Accepted: accepted for execution (returns queued status)
  - 400 Bad Request: invalid payload or missing fields
  - 401 Unauthorized

## Notes
- Security: Production deployments MUST protect endpoints with authentication
  and least-privilege access. Prefer short-lived tokens for fleet operations.
- Observability: Emit structured logs for each request with `vehicleId` and
  request id; include metrics for request rate, error rate, and latency.
- Performance: p95 latency target for GET requests: < 300ms in typical
  operating region (define precise target in project plan).

## Examples
- GET example:
  - `GET https://api.example.com/charging/status?vehicleId=V12345`

- POST example:
  - POST https://api.example.com/charging/exercise
  - body: `{ "vehicleId": "V12345", "exerciseType": "diagnostic" }`
