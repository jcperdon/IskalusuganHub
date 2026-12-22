# IskalusuganHub API

Backend for IskalusuganHub, a clinic management system for patient accounts, staff, appointments, consultations, medicine inventory, and dispensing. Built with ASP.NET Core Web API, EF Core, and SQLite.

## Run

Requires the .NET 11 SDK. From the repository root:

```powershell
dotnet run --project backend/IskalusuganHub.Api/IskalusuganHub.Api.csproj --launch-profile http
```

Open the landing page at `http://localhost:5016/` and Swagger at `http://localhost:5016/swagger`. The API serves the frontend and API from the same origin. The SQLite database is created at `database/iskalusugan.db` on first start. Development startup seeds two service types, one fictional staff record, and fictional Paracetamol, Cetirizine, and oral rehydration salts inventory. It does not create patient appointments.

Development demo shortcuts are `Admin` / `admin` and `Staff` / `staff`. Admin has full access and can manage staff, services, and staff accounts. Staff manage patient records, appointments, inventory, dispensing, and patient portal accounts. Staff issue patients a short ID such as `PAT-1` with temporary password `patient1`; patients can change their password after signing in. Patient endpoints return only data for the signed-in patient. Patients can request an appointment time or service type change, which staff must review. Accounts use protected, HTTP-only, same-site cookies. Shared Admin and Staff credentials are for local classroom development only.

Set `ASPNETCORE_ENVIRONMENT=Development` to enable Swagger. Set `ConnectionStrings__Clinic` to change the SQLite connection string. Set `AllowedOrigins__0`, `AllowedOrigins__1`, etc. to configure frontend origins.

## Endpoints

| Area | Routes |
| --- | --- |
| Dashboard | `GET /api/dashboard` |
| Sign-in | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password` (Patient) |
| Patient portal access (Staff/Admin) | `POST /api/auth/patient-accounts` |
| Staff account setup (Admin) | `POST /api/auth/staff-accounts` |
| Patient portal (Patient) | `GET /api/patient-portal/me`, `/appointments`, `/dispenses`, `/medicines`, `/services`, `/change-requests`; `POST /api/patient-portal/appointments/{id}/change-requests` |
| Appointment change review (Staff/Admin) | `GET /api/appointment-change-requests`, `POST /api/appointment-change-requests/{id}/approve`, `/decline` |
| Patients | `GET/POST /api/patients`, `GET/PUT/DELETE /api/patients/{id}`; list accepts `search`; deletion removes related history and portal access |
| Staff | `GET/POST /api/staff`, `GET/PUT/DELETE /api/staff/{id}`; list accepts `includeInactive`; only Admin can delete staff |
| Service types | `GET/POST /api/servicetypes`, `GET/PUT /api/servicetypes/{id}` |
| Appointments/consultations | `GET/POST /api/consultations`, `GET/PUT /api/consultations/{id}`, `POST /api/consultations/{id}/cancel`, `POST /api/consultations/{id}/complete`, `DELETE /api/consultations/{id}/history` (completed only) |
| Medicines | `GET/POST /api/medicines`, `GET/PUT /api/medicines/{id}`, `POST /api/medicines/{id}/restock`, `GET /api/medicines/alerts/low-stock`, `GET /api/medicines/alerts/expiring` |
| Dispensing | `GET/POST /api/medicinedispenses`; list accepts `patientId` or `consultationId` |

Consultation list filters: `patientId`, `staffMemberId`, `status`, `dateFrom`, `dateTo`, and `search`. Medicine list filters: `search`, `lowStockOnly`, and `includeInactive`.

## Rules

- Appointments must be in the future, reference an active service and staff member, and must not overlap another scheduled appointment for that staff member. Appointment length comes from the service type.
- Cancelled appointments release their slot. Only scheduled appointments can be rescheduled, cancelled, or completed.
- Staff must resolve a patient's pending change request before completing, rescheduling, or cancelling the appointment.
- A consultation must be completed before it can be used for dispensing.
- Dispensing checks active medicine, expiry date, and available stock. The dispense record and stock deduction run in one database transaction.
- Validation errors return HTTP 400; missing records return 404; conflicts such as occupied slots, insufficient stock, and invalid status transitions return 409 or 400 with a `message`.

## Example requests

Create a made-up patient:

```json
{
  "firstName": "Jamie",
  "lastName": "Reyes",
  "sex": "Female",
  "dateOfBirth": "2000-05-18",
  "contactNumber": "09170000000",
  "email": "jamie@example.test",
  "address": "Sample Street"
}
```

Book an appointment (`scheduledAt` must be a future ISO 8601 timestamp with an offset):

```json
{
  "patientId": 1,
  "serviceTypeId": 1,
  "staffMemberId": 1,
  "scheduledAt": "2030-01-15T09:00:00+08:00"
}
```

Mark it complete with notes using `POST /api/consultations/{id}/complete`:

```json
{ "notes": "Follow-up in one week." }
```

Dispense after completion (`POST /api/medicinedispenses`):

```json
{
  "consultationId": 1,
  "medicineId": 1,
  "quantity": 5,
  "instructions": "Take as directed by the health worker."
}
```

## Database note

The app uses `EnsureCreated` for a quick classroom demo. The data model and relationship overview are in the root `database/` folder. If the schema changes after the local database has been created, delete the ignored local demo database and restart, or replace `EnsureCreated` with EF Core migrations as the database handoff requires. Do not use real patient data in demo or source-controlled files.
