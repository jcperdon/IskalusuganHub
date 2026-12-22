using System.Security.Claims;
using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[Authorize(Roles = "Patient"), ApiController, Route("api/patient-portal")]
public class PatientPortalController(ClinicDbContext db) : ControllerBase
{
    private int PatientId => int.Parse(User.FindFirstValue("patient_id")!);

    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var patient = await db.Patients.AsNoTracking().Where(p => p.Id == PatientId)
            .Select(p => new { p.FirstName, p.LastName, p.PatientNumber }).SingleOrDefaultAsync();
        return patient is null ? NotFound() : Ok(patient);
    }

    [HttpGet("appointments")]
    public async Task<ActionResult<IEnumerable<ConsultationView>>> Appointments()
    {
        var rows = await db.Consultations.AsNoTracking().Where(c => c.PatientId == PatientId)
            .Include(c => c.Patient).Include(c => c.ServiceType).Include(c => c.StaffMember)
            .OrderByDescending(c => c.ScheduledAt).ToListAsync();
        return Ok(rows.Select(c => new ConsultationView(c.Id, c.PatientId,
            $"{c.Patient!.FirstName} {c.Patient.LastName}", c.ServiceTypeId, c.ServiceType!.Name,
            c.StaffMemberId, $"{c.StaffMember!.FirstName} {c.StaffMember.LastName}", c.ScheduledAt, c.Status, c.Notes)));
    }

    [HttpGet("dispenses")]
    public async Task<ActionResult<IEnumerable<DispenseView>>> Dispenses()
    {
        var rows = await db.MedicineDispenses.AsNoTracking()
            .Where(d => d.Consultation!.PatientId == PatientId)
            .Include(d => d.Medicine).Include(d => d.Consultation).ThenInclude(c => c!.Patient)
            .OrderByDescending(d => d.DispensedAtUtc).ToListAsync();
        return Ok(rows.Select(d => new DispenseView(d.Id, d.ConsultationId, d.Consultation!.PatientId,
            $"{d.Consultation.Patient!.FirstName} {d.Consultation.Patient.LastName}", d.MedicineId,
            d.Medicine!.Name + (d.Medicine.Strength is null ? "" : " " + d.Medicine.Strength),
            d.Quantity, d.Instructions, d.DispensedAtUtc)));
    }

    [HttpGet("medicines")]
    public async Task<IActionResult> Medicines() => Ok(await db.Medicines.AsNoTracking().Where(m => m.IsActive)
        .OrderBy(m => m.Name).Select(m => new { m.Name, m.Strength, m.Unit, m.StockQuantity, m.ExpirationDate }).ToListAsync());

    [HttpGet("services")]
    public async Task<IActionResult> Services() => Ok(await db.ServiceTypes.AsNoTracking().Where(s => s.IsActive)
        .OrderBy(s => s.Name).Select(s => new { s.Id, s.Name, s.DurationMinutes }).ToListAsync());

    [HttpGet("change-requests")]
    public async Task<ActionResult<IEnumerable<AppointmentChangeView>>> ChangeRequests()
    {
        var rows = await db.AppointmentChangeRequests.AsNoTracking().Where(r => r.PatientId == PatientId)
            .Include(r => r.Patient).Include(r => r.Consultation).ThenInclude(c => c!.ServiceType)
            .Include(r => r.ServiceType).OrderByDescending(r => r.CreatedAtUtc).ToListAsync();
        return Ok(rows.Select(r => new AppointmentChangeView(r.Id, r.ConsultationId, r.PatientId,
            $"{r.Patient!.FirstName} {r.Patient.LastName}", r.Consultation!.ServiceType!.Name,
            r.Consultation.ScheduledAt, r.ServiceType!.Name, r.RequestedAt, r.Reason,
            r.Status.ToString(), r.StaffResponse, r.CreatedAtUtc)));
    }

    [HttpPost("appointments/{consultationId:int}/change-requests")]
    public async Task<IActionResult> RequestChange(int consultationId, PatientAppointmentChangeRequest request)
    {
        var consultation = await db.Consultations.SingleOrDefaultAsync(c => c.Id == consultationId && c.PatientId == PatientId);
        if (consultation is null) return NotFound(new { message = "Appointment was not found." });
        if (consultation.Status != ConsultationStatus.Scheduled) return Conflict(new { message = "Only scheduled appointments can be changed." });
        if (request.RequestedAt <= DateTimeOffset.UtcNow) return BadRequest(new { message = "Choose a future date and time." });
        var service = await db.ServiceTypes.SingleOrDefaultAsync(s => s.Id == request.ServiceTypeId && s.IsActive);
        if (service is null) return BadRequest(new { message = "Choose an active appointment type." });
        if (await db.AppointmentChangeRequests.AnyAsync(r => r.ConsultationId == consultationId && r.Status == AppointmentChangeStatus.Pending))
            return Conflict(new { message = "There is already a pending change request for this appointment." });

        var change = new AppointmentChangeRequest
        {
            ConsultationId = consultationId, PatientId = PatientId,
            ServiceTypeId = service.Id, RequestedAt = request.RequestedAt.ToUniversalTime(),
            Reason = request.Reason?.Trim()
        };
        db.AppointmentChangeRequests.Add(change);
        await db.SaveChangesAsync();
        return Ok(new { change.Id, change.Status, message = "Your change request was sent to the clinic." });
    }
}
