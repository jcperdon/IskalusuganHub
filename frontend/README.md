# Frontend

The frontend uses plain HTML, CSS, and JavaScript. It includes the landing and sign-in pages, the staff workspace, and the patient portal.

## Run

From the repository root, start the API and frontend web host:

```powershell
dotnet run --project backend/IskalusuganHub.Api/IskalusuganHub.Api.csproj --launch-profile http
```

Open **http://localhost:5016/**. The API project serves the frontend and JSON endpoints on the same origin. Do not open HTML files directly from disk; browser API and cookie authentication require the local web host.

## Pages

- `index.html`: choose the patient or clinic staff portal
- `login.html`: role-specific sign-in
- `portal.html`: patient appointments, medicine and dispensing information, appointment change requests, and password settings
- `public/`: staff dashboard and patient, staff, appointment, inventory, and dispensing pages

Shared styles are in `src/css/`; page behavior and API requests are in `src/js/`. The API enforces role access and patient record ownership; client-side checks provide quick feedback and do not replace server validation.

Use fictional patient information during development.
