using System.ComponentModel.DataAnnotations;

namespace IskalusuganHub.Api.Models;

public enum ConsultationStatus { Scheduled, Completed, Cancelled }

public class Consultation
{
    public int Id { get; set; }
    public int PatientId { get; set; }
    public Patient? Patient { get; set; }
    public int ServiceTypeId { get; set; }
    public ServiceType? ServiceType { get; set; }
    public int StaffMemberId { get; set; }
    public StaffMember? StaffMember { get; set; }
    public DateTimeOffset ScheduledAt { get; set; }
    public ConsultationStatus Status { get; set; } = ConsultationStatus.Scheduled;
    [MaxLength(3000)] public string? Notes { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public ICollection<MedicineDispense> MedicineDispenses { get; set; } = [];
}
