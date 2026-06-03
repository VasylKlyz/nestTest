# nestBasicExample API Examples

## Register

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "content-type: application/json" \
  -d '{
    "brandId": "brandA",
    "email": "user@example.com",
    "password": "password123"
  }'
```

## Login

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "content-type: application/json" \
  -d '{
    "brandId": "brandA",
    "email": "user@example.com",
    "password": "password123"
  }'
```

## Profile

```bash
curl http://localhost:3000/profile/me \
  -H "authorization: Bearer ACCESS_TOKEN"
```

## PSP Callback

```bash
curl -X POST http://localhost:3000/webhooks/psp/stripe \
  -H "content-type: application/json" \
  -H "x-brand-id: brandA" \
  -H "x-idempotency-key: idem_123" \
  -d '{
    "eventId": "evt_123",
    "eventType": "payment.succeeded",
    "payload": {
      "amount": 1000,
      "currency": "EUR"
    }
  }'
```

Expected first response:

```json
{
  "accepted": true,
  "duplicate": false,
  "rawEventId": "..."
}
```

Expected duplicate response:

```json
{
  "accepted": true,
  "duplicate": true,
  "rawEventId": "..."
}
```

## GSP Callback

```bash
curl -X POST http://localhost:3000/webhooks/gsp/game-provider-a \
  -H "content-type: application/json" \
  -H "x-brand-id: brandA" \
  -H "x-idempotency-key: game_evt_123" \
  -d '{
    "eventId": "game_evt_123",
    "eventType": "round.finished",
    "payload": {
      "roundId": "round_1",
      "playerId": "player_1"
    }
  }'
```

## Structured Error Shape

```json
{
  "statusCode": 400,
  "error": "HTTP_ERROR",
  "message": "...",
  "details": {},
  "path": "/example",
  "requestId": "..."
}
```
