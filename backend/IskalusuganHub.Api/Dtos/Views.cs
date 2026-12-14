using IskalusuganHub.Api.Models;

namespace IskalusuganHub.Api.Dtos;

public record ConsultationView(int Id, int PatientId, string PatientName, int ServiceTypeId, string ServiceType,
    int StaffMemberId, string StaffName, DateTimeOffset ScheduledAt, ConsultationStatus Status, string? Notes);

public record DispenseView(int Id, int ConsultationId, int PatientId, string PatientName, int MedicineId,
    string Medicine, int Quantity, string? Instructions, DateTime DispensedAtUtc);
