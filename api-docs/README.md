# MyStore API

This document accompanies the OpenAPI spec (`openapi.yaml`) and highlights the core resources of the MyStore service.

## Authentication

All protected endpoints expect the header `X-App-Key: demo-app-key`. The `/health` route is public.

## Resources

### Health
- `GET /health` – confirms the API is alive.

### Users
- `GET /api/users` – list demo users.
- `GET /api/users/{id}` – single user payload.

### Products
- `GET /api/products` – list catalog entries.
- `GET /api/products/{id}` – product details.
- `POST /api/products` – body `{ name, price, category?, description? }`.
- `PATCH /api/products/{id}` – update any mutable field.

### Carts
- `GET /api/carts?userId=` – filter by owner.
- `GET /api/carts/{id}` – cart with enriched line items + totals.
- `POST /api/carts` – body `{ userId, items?: [{ productId, quantity }] }`.
- `POST /api/carts/{id}/items` – add or increment an item.
- `DELETE /api/carts/{id}/items/{productId}` – remove an item entirely.

### Summary
- `GET /api/summary` – returns `{ totals, productTotals }` for dashboards.

For schemas, response samples, and try-it-out capabilities, open the OpenAPI viewer inside this folder.
