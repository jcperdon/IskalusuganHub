using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[Authorize(Roles = "Admin,Staff"), ApiController, Route("api/[controller]")]
public class DashboardController(ClinicDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<DashboardResponse>> Get()
    {
        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var start = new DateTimeOffset(today.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);
        var end = start.AddDays(1);
        var appointments = await db.Consultations.AsNoTracking()
            .Where(c => c.Status == ConsultationStatus.Scheduled && c.ScheduledAt >= start && c.ScheduledAt < end)
            .CountAsync();
        var upcoming = await db.Consultations.AsNoTracking()
            .CountAsync(c => c.Status == ConsultationStatus.Scheduled && c.ScheduledAt >= now);
        var lowStock = await db.Medicines.AsNoTracking().CountAsync(m => m.IsActive && m.StockQuantity <= m.LowStockThreshold);
        var expiring = await db.Medicines.AsNoTracking().CountAsync(m => m.IsActive && m.ExpirationDate <= today.AddDays(30));
        return Ok(new DashboardResponse(await db.Patients.CountAsync(), appointments, upcoming, lowStock, expiring));
    }
}
