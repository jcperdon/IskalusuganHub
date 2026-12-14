# Database

The API uses EF Core with SQLite. On first startup it creates `iskalusugan.db` in this folder and seeds two service types, one fictional staff member, and one generic inventory item. The database file and SQLite journal files are ignored by Git. Do not put real patient data in the demo database.

## Entity relationships

```mermaid
erDiagram
    PATIENT ||--o{ CONSULTATION : books
    SERVICE_TYPE ||--o{ CONSULTATION : categorizes
    STAFF_MEMBER ||--o{ CONSULTATION : handles
    CONSULTATION ||--o{ MEDICINE_DISPENSE : authorizes
    MEDICINE ||--o{ MEDICINE_DISPENSE : contains
```

| Table/entity | Purpose | Main relationships |
| --- | --- | --- |
| `Patient` | Patient contact and demographic record | Has many consultations |
| `ServiceType` | Clinic service and its appointment duration | Has many consultations |
| `StaffMember` | Clinic staff record and active status | Handles many consultations |
| `Consultation` | Appointment, status, and consultation notes | Belongs to patient, service type, and staff member; has dispensing records |
| `Medicine` | Inventory item, stock level, threshold, and expiry | Has many dispensing records |
| `MedicineDispense` | Medicine and quantity dispensed for a completed consultation | Belongs to a consultation and medicine |

## Schema ownership

Entity classes and the EF Core `ClinicDbContext` currently live in `backend/IskalusuganHub.Api/Models` and `backend/IskalusuganHub.Api/Data`. They are kept with the API because they are compiled and used by the backend. This folder holds database-specific documentation and the local SQLite file.

The current API calls `EnsureCreated` for a simple classroom setup. `EnsureCreated` does not update an existing database when entity definitions change. For schema changes during development, delete the local ignored `iskalusugan.db` and restart the API. Before a shared or deployed database is needed, switch to EF Core migrations and commit the migration files with the backend.
