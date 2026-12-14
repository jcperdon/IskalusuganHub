using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[ApiController, Route("api/[controller]")]
public class PatientsController(ClinicDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Patient>>> GetAll([FromQuery] string? search)
    {
        var query = db.Patients.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p => p.FirstName.Contains(term) || p.LastName.Contains(term) || (p.ContactNumber != null && p.ContactNumber.Contains(term)));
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
        if (await db.Consultations.AnyAsync(c => c.PatientId == id)) return Conflict(new { message = "This patient has appointment history and cannot be deleted." });
        db.Patients.Remove(patient); await db.SaveChangesAsync(); return NoContent();
    }
}
