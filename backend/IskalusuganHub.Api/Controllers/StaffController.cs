using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[ApiController, Route("api/staff")]
public class StaffController(ClinicDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<StaffMember>>> GetAll([FromQuery] bool includeInactive = false) =>
        Ok(await db.StaffMembers.AsNoTracking().Where(s => includeInactive || s.IsActive).OrderBy(s => s.LastName).ToListAsync());

    [HttpGet("{id:int}")]
    public async Task<ActionResult<StaffMember>> Get(int id) => await db.StaffMembers.FindAsync(id) is { } staff ? Ok(staff) : NotFound();

    [HttpPost]
    public async Task<ActionResult<StaffMember>> Create(StaffRequest request)
    {
        var staff = new StaffMember(); staff.Apply(request); db.StaffMembers.Add(staff); await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = staff.Id }, staff);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, StaffRequest request)
    {
        var staff = await db.StaffMembers.FindAsync(id); if (staff is null) return NotFound();
        staff.Apply(request); await db.SaveChangesAsync(); return NoContent();
    }
}
