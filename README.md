# IskalusuganHub

IskalusuganHub is a clinic management web application for patient records, appointments, consultation notes, medicine inventory, and dispensing. It replaces paper logbooks and spreadsheets with a shared staff workspace and a private patient portal. The project is built for the PUP community and uses fictional patient information for development.

## Team members and roles

Group 5, BSCS 3-5:

| Member | Responsibilities |
| --- | --- |
| James | Project Manager, Frontend and integration |
| Diana | Backend API and server-side validation |
| Crystal | Database and documentation |
| Angelo | Documentation |
| Joaquin | Program Testing |

## Features

- Admin and clinic staff have different permissions. Admins manage staff, staff accounts, and services; staff manage patients, appointments, medicine, and dispensing.
- Staff create patient portal accounts without requiring an email address. Patients sign in with a short ID such as `PAT-1` and the temporary password `patient1`, then can change their password.
- Patients can see their own appointments, dispense history, and active medicine stock. They can request an appointment time or type change for staff review.
- Appointment validation prevents past bookings, overlapping appointments, and completing, rescheduling, or cancelling an appointment while a patient change request is pending.
- Dispensing checks active stock, expiry, and quantity, then deducts stock when a medicine is dispensed.
- Staff can remove the history of a completed appointment. Admins and staff can delete patient records with their related history. Admins can delete staff with no appointment history; staff with history can be marked inactive.
- The dashboard shows appointments and medicine alerts. Patient and staff searches support live patient suggestions.

## Architecture

```mermaid
flowchart LR
    Browser[Patient, staff, or admin browser]
    UI[HTML, CSS, JavaScript frontend]
    API[ASP.NET Core Web API<br/>Controllers, validation, authorization]
    EF[Entity Framework Core]
    DB[(SQLite database)]

    Browser --> UI
    UI -->|HTTP API and secure session cookie| API
    API --> EF
    EF --> DB
```

The API serves the frontend and JSON endpoints from the same origin. ASP.NET Core cookie authentication identifies the signed-in role; patient data endpoints derive the patient identity from the server-side session. The local SQLite database is created on first run and is ignored by Git.

## Setup and installation

### Requirements

- .NET 11 SDK
- Git

### Run locally

From the repository root:

```powershell
dotnet restore backend/IskalusuganHub.Api/IskalusuganHub.Api.csproj
dotnet run --project backend/IskalusuganHub.Api/IskalusuganHub.Api.csproj --launch-profile http
```

Open **http://localhost:5016/**. Keep the terminal open while using the application; press `Ctrl+C` to stop it. Swagger is available at **http://localhost:5016/swagger** in the Development environment.

The first run creates `database/iskalusugan.db` and seeds two service types, one fictional staff record, and sample medicine inventory. It does not create patient appointments; staff can add patient records and book appointments through the interface. The current local development database may have other data, but database and SQLite journal files are not part of Git.

### Development sign-ins

- Admin: `Admin` / `admin`
- Clinic staff: `Staff` / `staff`
- Patient: the ID and password provided by clinic staff; the current simple temporary password is `patient1`

These shared Admin and Staff credentials are for local classroom development only. Staff can create individual staff IDs and passwords from **Staff and services**.

## Project layout

- `frontend/index.html`, `login.html`, `portal.html`: landing page, sign-in, and patient portal
- `frontend/public/`: staff workspace pages
- `frontend/src/css/`, `frontend/src/js/`: shared styles and frontend behavior
- `backend/IskalusuganHub.Api/`: ASP.NET Core API, authorization, EF Core data model, and SQLite setup
- `database/README.md`: database relationships and schema notes

See [backend API documentation](backend/IskalusuganHub.Api/README.md) for routes and server-side rules, and [frontend notes](frontend/README.md) for the browser application.

## Demo data and privacy

Medicine names are real generic names; stock counts, expiry dates, and patient details are fictional. Use made-up patient information only. Do not enter real patient or health data into the development database.
