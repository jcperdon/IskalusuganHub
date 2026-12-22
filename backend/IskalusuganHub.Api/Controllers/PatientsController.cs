using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[Authorize(Roles = "Admin,Staff"), ApiController, Route("api/[controller]")]
public class PatientsController(ClinicDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Patient>>> GetAll([FromQuery] string? search)
    {
        var query = db.Patients.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            if (term.StartsWith("PAT-", StringComparison.OrdinalIgnoreCase) && int.TryParse(term[4..], out var patientId))
                query = query.Where(p => p.Id == patientId);
            else if (int.TryParse(term, out var numericId))
                query = query.Where(p => p.Id == numericId || (p.ContactNumber != null && p.ContactNumber.Contains(term)));
            else
            {
                var nameTerm = term.ToLower();
                query = query.Where(p => p.FirstName.ToLower().Contains(nameTerm) || p.LastName.ToLower().Contains(nameTerm) ||
                    (p.ContactNumber != null && p.ContactNumber.Contains(term)));
            }
        }
        return Ok(await query.OrderBy(p => p.LastName).ThenBy(p => p.FirstName).ToListAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Patient>> Get(int id) => await db.Patients.FindAsync(id) is { } patient ? Ok(patient) : NotFound();

    [HttpPost]
    public async Task<ActionResult<Patient>> Create(PatientRequest request)
    {
        var patient = new Patient(); patient.Apply(request); db.Patients.Add(patient); await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = patient.Id }, patient);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, PatientRequest request)
    {
        var patient = await db.Patients.FindAsync(id); if (patient is null) return NotFound();
        patient.Apply(request); await db.SaveChangesAsync(); return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var patient = await db.Patients.FindAsync(id); if (patient is null) return NotFound();
        var consultations = await db.Consultations.Where(c => c.PatientId == id).ToListAsync();
        var consultationIds = consultations.Select(c => c.Id).ToArray();
        var changeRequests = await db.AppointmentChangeRequests.Where(r => r.PatientId == id || consultationIds.Contains(r.ConsultationId)).ToListAsync();
        var dispenses = await db.MedicineDispenses.Where(d => consultationIds.Contains(d.ConsultationId)).ToListAsync();
        db.AppointmentChangeRequests.RemoveRange(changeRequests);
        db.MedicineDispenses.RemoveRange(dispenses);
        db.Consultations.RemoveRange(consultations);
        db.Patients.Remove(patient); await db.SaveChangesAsync(); return NoContent();
    }
}
