using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace IskalusuganHub.Api.Models;

public class Patient
{
    public int Id { get; set; }
    [NotMapped] public string PatientNumber => $"PAT-{Id}";
    [Required, MaxLength(80)] public string FirstName { get; set; } = string.Empty;
    [Required, MaxLength(80)] public string LastName { get; set; } = string.Empty;
    [MaxLength(20)] public string? Sex { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    [MaxLength(30)] public string? ContactNumber { get; set; }
    [EmailAddress, MaxLength(120)] public string? Email { get; set; }
    [MaxLength(250)] public string? Address { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public ICollection<Consultation> Consultations { get; set; } = [];
}
