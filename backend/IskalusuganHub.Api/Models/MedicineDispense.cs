using System.ComponentModel.DataAnnotations;

namespace IskalusuganHub.Api.Models;

public class MedicineDispense
{
    public int Id { get; set; }
    public int ConsultationId { get; set; }
    public Consultation? Consultation { get; set; }
    public int MedicineId { get; set; }
    public Medicine? Medicine { get; set; }
    [Range(1, int.MaxValue)] public int Quantity { get; set; }
    [MaxLength(500)] public string? Instructions { get; set; }
    public DateTime DispensedAtUtc { get; set; } = DateTime.UtcNow;
}
