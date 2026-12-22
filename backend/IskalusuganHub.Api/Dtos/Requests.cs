using System.ComponentModel.DataAnnotations;
using IskalusuganHub.Api.Models;

namespace IskalusuganHub.Api.Dtos;

public record PatientRequest(
    [Required, MaxLength(80)] string FirstName,
    [Required, MaxLength(80)] string LastName,
    [MaxLength(20)] string? Sex,
    DateOnly? DateOfBirth,
    [Phone, MaxLength(30)] string? ContactNumber,
    [EmailAddress, MaxLength(120)] string? Email,
    [MaxLength(250)] string? Address);

public record StaffRequest(
    [Required, MaxLength(80)] string FirstName,
    [Required, MaxLength(80)] string LastName,
    [Required, MaxLength(80)] string Role,
    [Phone, MaxLength(30)] string? ContactNumber,
    bool IsActive = true);

public record ServiceTypeRequest(
    [Required, MaxLength(100)] string Name,
    [MaxLength(300)] string? Description,
    [Range(5, 240)] int DurationMinutes = 30,
    bool IsActive = true);

public record ConsultationRequest(
    [Range(1, int.MaxValue)] int PatientId,
    [Range(1, int.MaxValue)] int ServiceTypeId,
    [Range(1, int.MaxValue)] int StaffMemberId,
    DateTimeOffset ScheduledAt,
    [MaxLength(3000)] string? Notes = null);

public record ConsultationUpdateRequest(DateTimeOffset ScheduledAt, [MaxLength(3000)] string? Notes);

public record MedicineRequest(
    [Required, MaxLength(120)] string Name,
    [MaxLength(60)] string? Strength,
    [MaxLength(40)] string? Unit,
    [Range(0, int.MaxValue)] int StockQuantity,
    [Range(0, int.MaxValue)] int LowStockThreshold,
    DateOnly ExpirationDate,
    bool IsActive = true);

public record DispenseRequest(
    [Range(1, int.MaxValue)] int ConsultationId,
    [Range(1, int.MaxValue)] int MedicineId,
    [Range(1, int.MaxValue)] int Quantity,
    [MaxLength(500)] string? Instructions = null);

public record CompleteConsultationRequest([MaxLength(3000)] string? Notes);
public record PatientAppointmentChangeRequest([Range(1, int.MaxValue)] int ServiceTypeId, DateTimeOffset RequestedAt, [MaxLength(500)] string? Reason);
public record StaffAppointmentChangeResponse([MaxLength(500)] string? Response);
public record AppointmentChangeView(int Id, int ConsultationId, int PatientId, string PatientName,
    string CurrentServiceType, DateTimeOffset CurrentScheduledAt, string RequestedServiceType,
    DateTimeOffset RequestedAt, string? Reason, string Status, string? StaffResponse, DateTime CreatedAtUtc);
public record StockAdjustmentRequest([Range(1, int.MaxValue)] int QuantityToAdd);
public record DashboardResponse(int TotalPatients, int TodayAppointments, int UpcomingAppointments, int LowStockMedicines, int ExpiringSoonMedicines);

public static class RequestMappings
{
    public static void Apply(this Patient target, PatientRequest request)
    {
        target.FirstName = request.FirstName.Trim(); target.LastName = request.LastName.Trim(); target.Sex = request.Sex?.Trim();
        target.DateOfBirth = request.DateOfBirth; target.ContactNumber = request.ContactNumber?.Trim(); target.Email = request.Email?.Trim(); target.Address = request.Address?.Trim();
    }
    public static void Apply(this StaffMember target, StaffRequest request)
    {
        target.FirstName = request.FirstName.Trim(); target.LastName = request.LastName.Trim(); target.Role = request.Role.Trim(); target.ContactNumber = request.ContactNumber?.Trim(); target.IsActive = request.IsActive;
    }
    public static void Apply(this ServiceType target, ServiceTypeRequest request)
    {
        target.Name = request.Name.Trim(); target.Description = request.Description?.Trim(); target.DurationMinutes = request.DurationMinutes; target.IsActive = request.IsActive;
    }
    public static void Apply(this Medicine target, MedicineRequest request)
    {
        target.Name = request.Name.Trim(); target.Strength = request.Strength?.Trim(); target.Unit = request.Unit?.Trim(); target.StockQuantity = request.StockQuantity;
        target.LowStockThreshold = request.LowStockThreshold; target.ExpirationDate = request.ExpirationDate; target.IsActive = request.IsActive;
    }
}
