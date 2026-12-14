using System.ComponentModel.DataAnnotations;

namespace IskalusuganHub.Api.Models;

public class ServiceType
{
    public int Id { get; set; }
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [MaxLength(300)] public string? Description { get; set; }
    [Range(5, 240)] public int DurationMinutes { get; set; } = 30;
    public bool IsActive { get; set; } = true;
    public ICollection<Consultation> Consultations { get; set; } = [];
}
