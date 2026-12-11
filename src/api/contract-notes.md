# API integration notes

- Development uses the relative `/api/v1` base and the Vite-only proxy to `http://51.21.15.38`. The proxy does not encrypt its server-to-server hop. The client therefore permits only unauthenticated `GET /health` and `GET /catalog/options` over this proxy; all other calls remain blocked until HTTPS is available.
- The development auth mock is opt-in with `VITE_ENABLE_DEV_AUTH_MOCK=true` and only activates when `import.meta.env.DEV` is true. It never calls the API or stores form credentials. It is not a backend account/session and is disabled in production builds.
- Production does not use the Vite proxy. Set `VITE_API_BASE_URL` to a valid HTTPS API URL at build/deployment time; with no such URL, API calls remain blocked.
- Marketplace search supports `q` according to the observed `appliedFilters.q` response, although the Browse catalog Postman request does not list `q` among its query parameters.
- The My products description documents `q` and `sort`, while its example only shows `page` and `pageSize`. The client accepts all four parameters; backend acceptance of `q` and `sort` needs confirmation.
- The Product PATCH example sends only `condition` and `stains`. Other edit fields remain visible in the UI but are not sent until the backend team confirms support. Product image editing is not implemented.
- The Postman collection documents the avatar upload limit as `UPLOAD_AVATAR_MAX_BYTES` (5 MB by default). The profile UI enforces 5 MB to match that default; confirm the deployed backend has not overridden it.
- Register's Postman description/test expect `data.user` and session tokens, but the saved success response example contains only `data.user`. The frontend accepts a user-only response and directs the user to sign in; if both tokens are returned it keeps them in memory and offers in-app continuation. Confirm the live backend behavior.
- The collection marks Browse catalog and product details as bearer-authenticated. They cannot be tested through the HTTP proxy without exposing a real token; do not make those requests until HTTPS is available.
- Product deletion uses `DELETE /products/{productId}`. The backend enforces ownership and may return 403 for products not owned by the authenticated user. Favorites remain persisted in localStorage.
