# Pune Scenes frontend

The frontend is a React 19 application built with Vite. It reads published event data from the Django API and uses JWT authentication for Viewer, Host, and Admin workflows.

## Local development

```powershell
npm install
npm run dev
```

The default API is `http://127.0.0.1:8000/api/`. Set `VITE_API_BASE_URL` in `.env` when the backend runs elsewhere. Optional Firebase browser settings are documented in `.env.example`; backend service-account credentials must never be placed in this file.

## Checks

```powershell
npm run lint
npm run build
npm run preview
```

Production builds use real API data. When the API has no approved events, event discovery displays an empty state instead of sample events.
