using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[Authorize(Roles = "Admin,Staff"), ApiController, Route("api/[controller]")]
public class MedicinesController(ClinicDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Medicine>>> GetAll([FromQuery] string? search, [FromQuery] bool lowStockOnly = false,
        [FromQuery] bool includeInactive = false)
    {
        var query = db.Medicines.AsNoTracking().Where(m => includeInactive || m.IsActive);
        if (lowStockOnly) query = query.Where(m => m.StockQuantity <= m.LowStockThreshold);
        if (!string.IsNullOrWhiteSpace(search)) query = query.Where(m => m.Name.Contains(search.Trim()) || (m.Strength != null && m.Strength.Contains(search.Trim())));
        return Ok(await query.OrderBy(m => m.Name).ToListAsync());
    }

    [HttpGet("alerts/low-stock")]
    public async Task<ActionResult<IEnumerable<Medicine>>> LowStock() => Ok(await db.Medicines.AsNoTracking()
        .Where(m => m.IsActive && m.StockQuantity <= m.LowStockThreshold).OrderBy(m => m.StockQuantity).ToListAsync());

    [HttpGet("alerts/expiring")]
    public async Task<ActionResult<IEnumerable<Medicine>>> Expiring([FromQuery] int withinDays = 30)
    {
        if (withinDays is < 0 or > 365) return BadRequest(new { message = "withinDays must be between 0 and 365." });
        var cutoff = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(withinDays);
        return Ok(await db.Medicines.AsNoTracking().Where(m => m.IsActive && m.ExpirationDate <= cutoff)
            .OrderBy(m => m.ExpirationDate).ToListAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Medicine>> Get(int id) => await db.Medicines.FindAsync(id) is { } medicine ? Ok(medicine) : NotFound();

    [HttpPost]
    public async Task<ActionResult<Medicine>> Create(MedicineRequest request)
    {
        var medicine = new Medicine(); medicine.Apply(request); db.Medicines.Add(medicine); await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = medicine.Id }, medicine);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, MedicineRequest request)
    {
        var medicine = await db.Medicines.FindAsync(id); if (medicine is null) return NotFound();
        medicine.Apply(request); await db.SaveChangesAsync(); return NoContent();
    }

    [HttpPost("{id:int}/restock")]
    public async Task<ActionResult<Medicine>> Restock(int id, StockAdjustmentRequest request)
    {
        var medicine = await db.Medicines.FindAsync(id); if (medicine is null) return NotFound();
        try { medicine.StockQuantity = checked(medicine.StockQuantity + request.QuantityToAdd); }
        catch (OverflowException) { return BadRequest(new { message = "The resulting stock would be too large." }); }
        await db.SaveChangesAsync(); return Ok(medicine);
    }
}
