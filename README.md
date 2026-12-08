# MyStore

Node.js 22.12 or newer. From this folder:

1. `npm install`
2. `npm start` runs the API at http://localhost:4000
3. `npm run frontend` serves the pages. Open the printed URL.

The shop scripts are ES modules, so the pages are loaded from that server.

- `frontend/index.html` is the customer view
- `frontend/admin.html` is the catalog admin view

---

## API documentation

- `api-docs/README.md` describes each endpoint in Markdown for quick reference.
- `api-docs/openapi.yaml` is the OpenAPI contract; `api-docs/index.html` renders it through Stoplight Elements for interactive exploration.

Expect real projects to provide at least one of these formats. Markdown covers narrative context; OpenAPI feeds tooling such as Postman or code generators.


## Source layout

- `frontend/client.js` — API helper that wraps `fetch` and injects the `X-App-Key` header. `store-app.js` and `admin.js` import `createClient` from here.
- `frontend/store-app.js` — customer-facing logic (user selection, cart updates, Toastify notifications).
- `frontend/admin.js` — catalog management logic and summary chart wiring.

Each script defines three ES classes (Model, View, Controller). Classes keep responsibilities clear without introducing frameworks:

- Model stores UI state and performs API calls.
- View owns DOM queries, theme switching, and toast helpers.
- Controller binds events and orchestrates model/view updates.

Review the native class guide at [javascript.info/class](https://javascript.info/class) if you need a refresher on syntax and inheritance.

---

## External libraries

Two CDN-loaded dependencies are used:

1. **Toastify** for inline notifications.
2. **Chart.js** on the admin page to visualize `/api/summary` data.

Workflow when adopting similar libraries:

- Read the official documentation to confirm the global symbol that the CDN exposes and to copy the minimal example.
- Load a library with a classic script tag, then load the shop module after it. `DOMContentLoaded` still runs after the module is evaluated.
- Pin CDN URLs to explicit versions. Toastify is 1.12.0, Chart.js is 4.6.3, and Stoplight Elements is 9.0.30.
- Keep configuration objects adjacent to the component that uses them so adjustments remain localized.

`npm run lint:check` runs oxlint and oxfmt. See `backend/README.md` for the API process.
