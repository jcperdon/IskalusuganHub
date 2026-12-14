using System.ComponentModel.DataAnnotations;

namespace IskalusuganHub.Api.Models;

public class Medicine
{
    public int Id { get; set; }
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [MaxLength(60)] public string? Strength { get; set; }
    [MaxLength(40)] public string? Unit { get; set; }
    [Range(0, int.MaxValue)] public int StockQuantity { get; set; }
    [Range(0, int.MaxValue)] public int LowStockThreshold { get; set; } = 10;
    public DateOnly ExpirationDate { get; set; }
    public bool IsActive { get; set; } = true;
    public ICollection<MedicineDispense> Dispenses { get; set; } = [];
}
