using System.ComponentModel.DataAnnotations;

namespace IskalusuganHub.Api.Models;

public class StaffMember
{
    public int Id { get; set; }
    [Required, MaxLength(80)] public string FirstName { get; set; } = string.Empty;
    [Required, MaxLength(80)] public string LastName { get; set; } = string.Empty;
    [Required, MaxLength(80)] public string Role { get; set; } = "Health Worker";
    [MaxLength(30)] public string? ContactNumber { get; set; }
    public bool IsActive { get; set; } = true;
    public ICollection<Consultation> Consultations { get; set; } = [];
}
