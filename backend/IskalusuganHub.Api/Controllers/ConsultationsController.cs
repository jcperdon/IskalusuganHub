using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[Authorize(Roles = "Admin,Staff"), ApiController, Route("api/[controller]")]
public class ConsultationsController(ClinicDbContext db) : ControllerBase
{
    private IQueryable<Consultation> WithDetails() => db.Consultations.AsNoTracking()
        .Include(c => c.Patient).Include(c => c.ServiceType).Include(c => c.StaffMember);

    private static ConsultationView View(Consultation c) => new(c.Id, c.PatientId,
        $"{c.Patient!.FirstName} {c.Patient.LastName}", c.ServiceTypeId, c.ServiceType!.Name,
        c.StaffMemberId, $"{c.StaffMember!.FirstName} {c.StaffMember.LastName}", c.ScheduledAt, c.Status, c.Notes);

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ConsultationView>>> GetAll([FromQuery] int? patientId,
        [FromQuery] int? staffMemberId, [FromQuery] string? status, [FromQuery] DateOnly? dateFrom,
        [FromQuery] DateOnly? dateTo, [FromQuery] string? search)
    {
        var rows = await WithDetails().ToListAsync();
        if (patientId.HasValue) rows = rows.Where(c => c.PatientId == patientId).ToList();
        if (staffMemberId.HasValue) rows = rows.Where(c => c.StaffMemberId == staffMemberId).ToList();
        if (dateFrom.HasValue) rows = rows.Where(c => DateOnly.FromDateTime(c.ScheduledAt.UtcDateTime) >= dateFrom).ToList();
        if (dateTo.HasValue) rows = rows.Where(c => DateOnly.FromDateTime(c.ScheduledAt.UtcDateTime) <= dateTo).ToList();
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<ConsultationStatus>(status, true, out var parsed)) rows = rows.Where(c => c.Status == parsed).ToList();
        else if (!string.IsNullOrWhiteSpace(status)) return BadRequest(new { message = "Status must be Scheduled, Completed, or Cancelled." });
        if (!string.IsNullOrWhiteSpace(search)) rows = rows.Where(c => $"{c.Patient!.FirstName} {c.Patient.LastName}".Contains(search.Trim(), StringComparison.OrdinalIgnoreCase)).ToList();
        return Ok(rows.OrderBy(c => c.ScheduledAt).Select(View));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ConsultationView>> Get(int id)
    {
        var item = await WithDetails().SingleOrDefaultAsync(c => c.Id == id);
        return item is null ? NotFound() : Ok(View(item));
    }

    [HttpPost]
    public async Task<ActionResult<ConsultationView>> Create(ConsultationRequest request)
    {
        var error = await ValidateBooking(request.PatientId, request.ServiceTypeId, request.StaffMemberId, request.ScheduledAt);
        if (error is not null) return error;
        var item = new Consultation { PatientId = request.PatientId, ServiceTypeId = request.ServiceTypeId,
            StaffMemberId = request.StaffMemberId, ScheduledAt = request.ScheduledAt.ToUniversalTime() };
        db.Consultations.Add(item); await db.SaveChangesAsync();
        item = await WithDetails().SingleAsync(c => c.Id == item.Id);
        return CreatedAtAction(nameof(Get), new { id = item.Id }, View(item));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ConsultationView>> Reschedule(int id, ConsultationUpdateRequest request)
    {
        var item = await db.Consultations.SingleOrDefaultAsync(c => c.Id == id);
        if (item is null) return NotFound();
        if (item.Status != ConsultationStatus.Scheduled) return Conflict(new { message = "Only scheduled appointments can be changed." });
        if (await db.AppointmentChangeRequests.AnyAsync(r => r.ConsultationId == id && r.Status == AppointmentChangeStatus.Pending))
            return Conflict(new { message = "Review or decline the patient's pending appointment change request before rescheduling this appointment." });
        var error = await ValidateBooking(item.PatientId, item.ServiceTypeId, item.StaffMemberId, request.ScheduledAt, id);
        if (error is not null) return error;
        item.ScheduledAt = request.ScheduledAt.ToUniversalTime(); item.Notes = request.Notes?.Trim(); await db.SaveChangesAsync();
        return Ok(View(await WithDetails().SingleAsync(c => c.Id == id)));
    }

    [HttpPost("{id:int}/cancel")]
    public async Task<IActionResult> Cancel(int id)
    {
        var item = await db.Consultations.FindAsync(id); if (item is null) return NotFound();
        if (item.Status != ConsultationStatus.Scheduled) return Conflict(new { message = "Only scheduled appointments can be cancelled." });
        if (await db.AppointmentChangeRequests.AnyAsync(r => r.ConsultationId == id && r.Status == AppointmentChangeStatus.Pending))
            return Conflict(new { message = "Review or decline the patient's pending appointment change request before cancelling this appointment." });
        item.Status = ConsultationStatus.Cancelled;
        await db.SaveChangesAsync(); return NoContent();
    }

    [HttpPost("{id:int}/complete")]
    public async Task<IActionResult> Complete(int id, CompleteConsultationRequest request)
    {
        var item = await db.Consultations.FindAsync(id); if (item is null) return NotFound();
        if (item.Status != ConsultationStatus.Scheduled) return Conflict(new { message = "Only scheduled appointments can be completed." });
        if (await db.AppointmentChangeRequests.AnyAsync(r => r.ConsultationId == id && r.Status == AppointmentChangeStatus.Pending))
            return Conflict(new { message = "Review or decline the patient's pending appointment change request before completing this appointment." });
        item.Status = ConsultationStatus.Completed; item.Notes = request.Notes?.Trim(); await db.SaveChangesAsync(); return NoContent();
    }

    [HttpDelete("{id:int}/history")]
    public async Task<IActionResult> DeleteCompletedHistory(int id)
    {
        var item = await db.Consultations.SingleOrDefaultAsync(c => c.Id == id);
        if (item is null) return NotFound();
        if (item.Status != ConsultationStatus.Completed)
            return Conflict(new { message = "Only completed appointment history can be deleted." });

        var requests = await db.AppointmentChangeRequests.Where(r => r.ConsultationId == id).ToListAsync();
        var dispenses = await db.MedicineDispenses.Where(d => d.ConsultationId == id).ToListAsync();
        db.AppointmentChangeRequests.RemoveRange(requests);
        db.MedicineDispenses.RemoveRange(dispenses);
        db.Consultations.Remove(item);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task<BadRequestObjectResult?> ValidateBooking(int patientId, int serviceTypeId, int staffId,
        DateTimeOffset scheduledAt, int? exceptId = null)
    {
        if (scheduledAt <= DateTimeOffset.UtcNow) return BadRequest(new { message = "Appointments must be booked for a future date and time." });
        if (!await db.Patients.AnyAsync(p => p.Id == patientId)) return BadRequest(new { message = "Patient was not found." });
        var service = await db.ServiceTypes.SingleOrDefaultAsync(s => s.Id == serviceTypeId && s.IsActive);
        if (service is null) return BadRequest(new { message = "Active service type was not found." });
        if (!await db.StaffMembers.AnyAsync(s => s.Id == staffId && s.IsActive)) return BadRequest(new { message = "Active staff member was not found." });

        var requestedStart = scheduledAt.ToUniversalTime();
        var requestedEnd = requestedStart.AddMinutes(service.DurationMinutes);
        var existing = await db.Consultations.AsNoTracking()
            .Where(c => c.StaffMemberId == staffId && c.Status == ConsultationStatus.Scheduled && (!exceptId.HasValue || c.Id != exceptId.Value))
            .Select(c => new { c.ScheduledAt, c.ServiceType!.DurationMinutes }).ToListAsync();
        var conflict = existing.Any(c => requestedStart < c.ScheduledAt.AddMinutes(c.DurationMinutes) && c.ScheduledAt < requestedEnd);
        return conflict ? BadRequest(new { message = "This staff member already has an appointment during that time." }) : null;
    }
}
