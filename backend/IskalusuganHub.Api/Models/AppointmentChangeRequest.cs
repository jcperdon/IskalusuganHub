using System.ComponentModel.DataAnnotations;

namespace IskalusuganHub.Api.Models;

public enum AppointmentChangeStatus { Pending, Approved, Declined }

public class AppointmentChangeRequest
{
    public int Id { get; set; }
    public int ConsultationId { get; set; }
    public Consultation? Consultation { get; set; }
    public int PatientId { get; set; }
    public Patient? Patient { get; set; }
    public int ServiceTypeId { get; set; }
    public ServiceType? ServiceType { get; set; }
    public DateTimeOffset RequestedAt { get; set; }
    [MaxLength(500)] public string? Reason { get; set; }
    public AppointmentChangeStatus Status { get; set; } = AppointmentChangeStatus.Pending;
    [MaxLength(500)] public string? StaffResponse { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ResolvedAtUtc { get; set; }
}
