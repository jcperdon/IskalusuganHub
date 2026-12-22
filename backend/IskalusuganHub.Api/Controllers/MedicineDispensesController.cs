using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[Authorize(Roles = "Admin,Staff"), ApiController, Route("api/[controller]")]
public class MedicineDispensesController(ClinicDbContext db) : ControllerBase
{
    private IQueryable<MedicineDispense> WithDetails() => db.MedicineDispenses.AsNoTracking()
        .Include(d => d.Medicine).Include(d => d.Consultation).ThenInclude(c => c!.Patient);

    private static DispenseView View(MedicineDispense d) => new(d.Id, d.ConsultationId, d.Consultation!.PatientId,
        $"{d.Consultation.Patient!.FirstName} {d.Consultation.Patient.LastName}", d.MedicineId,
        d.Medicine!.Name, d.Quantity, d.Instructions, d.DispensedAtUtc);

    [HttpGet]
    public async Task<ActionResult<IEnumerable<DispenseView>>> GetAll([FromQuery] int? patientId, [FromQuery] int? consultationId)
    {
        var rows = await WithDetails().ToListAsync();
        if (patientId.HasValue) rows = rows.Where(d => d.Consultation!.PatientId == patientId).ToList();
        if (consultationId.HasValue) rows = rows.Where(d => d.ConsultationId == consultationId).ToList();
        return Ok(rows.OrderByDescending(d => d.DispensedAtUtc).Select(View));
    }

    [HttpPost]
    public async Task<ActionResult<DispenseView>> Create(DispenseRequest request)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var consultation = await db.Consultations.SingleOrDefaultAsync(c => c.Id == request.ConsultationId);
        if (consultation is null) return BadRequest(new { message = "Consultation was not found." });
        if (consultation.Status != ConsultationStatus.Completed) return Conflict(new { message = "Complete the consultation before dispensing medicine." });
        var medicine = await db.Medicines.SingleOrDefaultAsync(m => m.Id == request.MedicineId);
        if (medicine is null || !medicine.IsActive) return BadRequest(new { message = "Active medicine was not found." });
        if (medicine.ExpirationDate < DateOnly.FromDateTime(DateTime.UtcNow)) return Conflict(new { message = "Expired medicine cannot be dispensed." });
        if (medicine.StockQuantity < request.Quantity) return Conflict(new { message = $"Insufficient stock. Available quantity: {medicine.StockQuantity}." });

        medicine.StockQuantity -= request.Quantity;
        var dispense = new MedicineDispense { ConsultationId = consultation.Id, MedicineId = medicine.Id,
            Quantity = request.Quantity, Instructions = request.Instructions?.Trim(), DispensedAtUtc = DateTime.UtcNow };
        db.MedicineDispenses.Add(dispense);
        await db.SaveChangesAsync(); await transaction.CommitAsync();
        dispense = await WithDetails().SingleAsync(d => d.Id == dispense.Id);
        return CreatedAtAction(nameof(GetAll), new { consultationId = dispense.ConsultationId }, View(dispense));
    }
}
