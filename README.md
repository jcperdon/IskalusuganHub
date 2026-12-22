# IskalusuganHub

IskalusuganHub is a clinic and community health services appointment and medicine dispensing system. It is planned for staff use: staff can manage patient records, book and complete consultations, track medicine stock, and record dispensing.

## Project layout

```text
IskalusuganHub/
├── frontend/                    # Website UI (HTML, CSS, JavaScript or React)
│   ├── public/                   # Static files and images
│   └── src/
│       ├── css/                  # Stylesheets
│       └── js/                   # Frontend modules and API calls
├── backend/
│   └── IskalusuganHub.Api/       # ASP.NET Core Web API
│       ├── Controllers/          # HTTP API endpoints
│       ├── Data/                 # EF Core DbContext and seed data
│       ├── Dtos/                 # Request and response types
│       └── Models/               # Entity classes
├── database/                     # Local SQLite database and data model notes
└── README.md
```

The database file is created locally as `database/iskalusugan.db` when the API starts. It is ignored by Git. The database design is summarized in [database/README.md](database/README.md).

## Technology

- **Backend:** C#, ASP.NET Core Web API, Entity Framework Core
- **Database:** SQLite
- **API documentation:** Swagger UI in Development
- **Frontend:** planned in `frontend/`; the API supports a separate HTML/CSS/JavaScript or React frontend

## Run the backend

Install the .NET 11 SDK. From the repository root, run:

```powershell
dotnet run --project backend/IskalusuganHub.Api/IskalusuganHub.Api.csproj
```

The development launch profile starts the API at `http://localhost:5016` and `https://localhost:7065`. Open `https://localhost:7065/swagger` for the API explorer (or use the HTTP base URL if the local HTTPS certificate is not trusted).

You can also open `backend/IskalusuganHub.Api` and run `dotnet run` there. The API creates the SQLite file in the root `database/` folder in either case.

To replace the default SQLite connection string, set `ConnectionStrings__Clinic`. To allow a different frontend origin, configure `AllowedOrigins__0`, `AllowedOrigins__1`, and so on. The default CORS origins include common local development servers on ports 5500 and 5173.

## Main features

- Patient and health staff records
- Service types with appointment durations
- Appointment booking and rescheduling, with future-date and staff schedule overlap checks
- Cancellation and completion with consultation notes
- Medicine inventory with low-stock and expiry alerts
- Medicine dispensing with automatic stock deduction and checks for expired or insufficient stock
- Dashboard counts for patients, appointments, and inventory alerts

## Typical demo flow

1. Create a patient and, if needed, add staff, service types, or medicine stock.
2. Book a future consultation for the patient.
3. Complete the consultation and save notes.
4. Dispense medicine against the completed consultation.
5. Check the medicine inventory to see the reduced stock.

Use fictional patient information for demos. The API includes sample service types, one fictional staff member, and one generic sample inventory item; it does not include patient records.

## API and backend notes

See [the backend README](backend/IskalusuganHub.Api/README.md) for all routes, filters, request examples, and validation rules. The current classroom setup uses EF Core `EnsureCreated` to make a local database on first run; see [the database notes](database/README.md) before changing the schema or adding migrations.

## Team work areas

- `frontend/`: pages, forms, navigation, and calls to the API
- `backend/`: API behavior, server validation, and business rules
- `database/`: data model documentation and local SQLite file

Keep generated files (`bin`, `obj`, and the local `.db` file) out of commits. Do not commit real patient or health information.

## Team Members
- **Front-end:** Wakin, JC
- **Back-end:** Diana, Angelo
- **Database & Documentation:** Crystal
