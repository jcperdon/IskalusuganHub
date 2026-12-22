using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[Authorize(Roles = "Admin,Staff"), ApiController, Route("api/appointment-change-requests")]
public class AppointmentChangeRequestsController(ClinicDbContext db) : ControllerBase
{
    private IQueryable<AppointmentChangeRequest> Details() => db.AppointmentChangeRequests.AsNoTracking()
        .Include(r => r.Patient).Include(r => r.Consultation).ThenInclude(c => c!.ServiceType).Include(r => r.ServiceType);

    private static AppointmentChangeView View(AppointmentChangeRequest r) => new(r.Id, r.ConsultationId, r.PatientId,
        $"{r.Patient!.FirstName} {r.Patient.LastName}", r.Consultation!.ServiceType!.Name,
        r.Consultation.ScheduledAt, r.ServiceType!.Name, r.RequestedAt, r.Reason,
        r.Status.ToString(), r.StaffResponse, r.CreatedAtUtc);

    [HttpGet]
    public async Task<ActionResult<IEnumerable<AppointmentChangeView>>> GetAll([FromQuery] string? status)
    {
        var query = Details();
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<AppointmentChangeStatus>(status, true, out var parsed)) query = query.Where(r => r.Status == parsed);
        else if (!string.IsNullOrWhiteSpace(status)) return BadRequest(new { message = "Status must be Pending, Approved, or Declined." });
        return Ok((await query.OrderByDescending(r => r.CreatedAtUtc).ToListAsync()).Select(View));
    }

    [HttpPost("{id:int}/approve")]
    public async Task<IActionResult> Approve(int id, StaffAppointmentChangeResponse request)
    {
        var change = await db.AppointmentChangeRequests.Include(r => r.Consultation)
            .SingleOrDefaultAsync(r => r.Id == id);
        if (change is null) return NotFound();
        if (change.Status != AppointmentChangeStatus.Pending) return Conflict(new { message = "This request has already been reviewed." });
        var consultation = change.Consultation!;
        if (consultation.Status != ConsultationStatus.Scheduled)
            return Conflict(new { message = "This change request cannot be approved because the appointment is completed or cancelled. Decline the request instead." });
        if (change.RequestedAt <= DateTimeOffset.UtcNow) return Conflict(new { message = "The requested time has passed. Decline this request and ask the patient to submit a new one." });
        var service = await db.ServiceTypes.SingleOrDefaultAsync(s => s.Id == change.ServiceTypeId && s.IsActive);
        if (service is null) return Conflict(new { message = "The requested appointment type is no longer active." });
        var existing = await db.Consultations.AsNoTracking()
            .Where(c => c.StaffMemberId == consultation.StaffMemberId && c.Id != consultation.Id && c.Status == ConsultationStatus.Scheduled)
            .Select(c => new { c.ScheduledAt, c.ServiceType!.DurationMinutes }).ToListAsync();
        var requestedEnd = change.RequestedAt.AddMinutes(service.DurationMinutes);
        if (existing.Any(c => change.RequestedAt < c.ScheduledAt.AddMinutes(c.DurationMinutes) && c.ScheduledAt < requestedEnd))
            return Conflict(new { message = "That time conflicts with another appointment for this staff member. Decline the request and ask the patient to choose another time." });

        consultation.ScheduledAt = change.RequestedAt;
        consultation.ServiceTypeId = service.Id;
        change.Status = AppointmentChangeStatus.Approved;
        change.StaffResponse = request.Response?.Trim();
        change.ResolvedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { message = "The appointment was updated and the request approved." });
    }

    [HttpPost("{id:int}/decline")]
    public async Task<IActionResult> Decline(int id, StaffAppointmentChangeResponse request)
    {
        var change = await db.AppointmentChangeRequests.SingleOrDefaultAsync(r => r.Id == id);
        if (change is null) return NotFound();
        if (change.Status != AppointmentChangeStatus.Pending) return Conflict(new { message = "This request has already been reviewed." });
        change.Status = AppointmentChangeStatus.Declined;
        change.StaffResponse = request.Response?.Trim();
        change.ResolvedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return NoContent();
    }
}
