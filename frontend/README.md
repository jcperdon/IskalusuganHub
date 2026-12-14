# Frontend

This folder is reserved for the IskalusuganHub website UI. The backend is ready under `../backend/IskalusuganHub.Api`.

Suggested layout:

```text
frontend/
├── public/       # index.html and static assets
└── src/
    ├── css/      # page styles
    └── js/       # page behavior and fetch-based API client
```

Suggested first pages: dashboard, patients, appointments/consultations, medicine inventory, and dispensing. Configure the frontend to call the API base URL shown in the root README. The API enables local CORS origins on ports 5500 and 5173 by default.
