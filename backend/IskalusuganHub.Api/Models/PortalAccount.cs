using System.ComponentModel.DataAnnotations;

namespace IskalusuganHub.Api.Models;

public class PortalAccount
{
    public int Id { get; set; }
    [Required, MaxLength(254)] public string Email { get; set; } = string.Empty;
    [Required, MaxLength(254)] public string NormalizedEmail { get; set; } = string.Empty;
    [Required, MaxLength(300)] public string PasswordHash { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Role { get; set; } = string.Empty;
    public int? PatientId { get; set; }
    public Patient? Patient { get; set; }
    public int? StaffMemberId { get; set; }
    public StaffMember? StaffMember { get; set; }
}
