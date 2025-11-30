import json

# Minimal Lambda handler for two HTTP API routes:
# GET  /charging/status  -> returns current EV charging status
# POST /charging/exercise -> accepts "exercise" (diagnostic/test) payload for parked vehicle


def handler(event, context):
    try:
        method = event.get("requestContext", {}).get("http", {}).get("method") if isinstance(event.get("requestContext"), dict) else event.get("httpMethod")
        path = event.get("rawPath") or event.get("path")

        if method == "GET" and path and path.endswith("/charging/status"):
            return get_charging_status(event)
        elif method == "POST" and path and path.endswith("/charging/exercise"):
            return post_exercise(event)
        else:
            return response(404, {"message": "Not Found"})

    except Exception as e:
        return response(500, {"message": "Internal Server Error", "error": str(e)})


def get_charging_status(event):
    # In a real implementation, read from DB, telematics, or cache.
    example_payload = {
        "vehicleId": event.get("queryStringParameters", {}).get("vehicleId") if event.get("queryStringParameters") else None,
        "status": "charging",
        "plugged": True,
        "batteryLevel": 82,
        "estimatedTimeToFullMinutes": 45,
        "lastUpdated": "2025-11-27T12:00:00Z"
    }
    return response(200, example_payload)


def post_exercise(event):
    body = event.get("body")
    if event.get("isBase64Encoded"):
        body = base64.b64decode(body).decode()

    try:
        payload = json.loads(body) if body else {}
    except Exception:
        return response(400, {"message": "Invalid JSON payload"})

    # Validate minimal fields
    required = ["vehicleId", "exerciseType"]
    for r in required:
        if r not in payload:
            return response(400, {"message": f"Missing required field: {r}"})

    # Placeholder: accept and echo back
    result = {
        "received": True,
        "vehicleId": payload.get("vehicleId"),
        "exerciseType": payload.get("exerciseType"),
        "note": "Exercise command queued for execution",
    }
    return response(202, result)


def response(status_code, body_obj):
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body_obj)
    }
