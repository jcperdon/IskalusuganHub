using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[ApiController, Route("api/staff")]
public class StaffController(ClinicDbContext db) : ControllerBase
{
    [Authorize(Roles = "Admin,Staff"), HttpGet]
    public async Task<ActionResult<IEnumerable<StaffMember>>> GetAll([FromQuery] bool includeInactive = false) =>
        Ok(await db.StaffMembers.AsNoTracking().Where(s => includeInactive || s.IsActive).OrderBy(s => s.LastName).ToListAsync());

    [Authorize(Roles = "Admin,Staff"), HttpGet("{id:int}")]
    public async Task<ActionResult<StaffMember>> Get(int id) => await db.StaffMembers.FindAsync(id) is { } staff ? Ok(staff) : NotFound();

    [Authorize(Roles = "Admin"), HttpPost]
    public async Task<ActionResult<StaffMember>> Create(StaffRequest request)
    {
        var staff = new StaffMember(); staff.Apply(request); db.StaffMembers.Add(staff); await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = staff.Id }, staff);
    }

    [Authorize(Roles = "Admin"), HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, StaffRequest request)
    {
        var staff = await db.StaffMembers.FindAsync(id); if (staff is null) return NotFound();
        staff.Apply(request); await db.SaveChangesAsync(); return NoContent();
    }

    [Authorize(Roles = "Admin"), HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var staff = await db.StaffMembers.FindAsync(id); if (staff is null) return NotFound();
        if (await db.Consultations.AnyAsync(c => c.StaffMemberId == id))
            return Conflict(new { message = "This staff member has appointment history and cannot be deleted. Set the staff member inactive instead." });
        db.StaffMembers.Remove(staff);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
