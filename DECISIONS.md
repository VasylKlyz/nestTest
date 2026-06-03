# Decisions

## Sessions

The API uses opaque bearer tokens. Only a SHA-256 hash of the token is stored in `sessions`, so a session can be revoked by deleting the row.

## Tenants

Tenant data is scoped by `brandId`.

- User uniqueness is `(brandId, email)`.
- Webhook idempotency is `(brandId, sourceKind, provider, idempotencyKey)`.

## Webhooks

PSP and GSP webhooks validate the request shape and persist the raw payload. They do not update balances.

Later processing can consume `raw_events`.

## Idempotency

Duplicate webhook delivery is handled with database unique constraints. The service writes `raw_events` and `idempotency_keys` in one transaction.

If the same key is received again for the same brand/source/provider, the API returns `accepted: true` and `duplicate: true`.

## Errors

Errors use one JSON shape and include `requestId`.

```json
{
  "statusCode": 400,
  "error": "HTTP_ERROR",
  "message": "...",
  "details": null,
  "path": "/example",
  "requestId": "..."
}
```
