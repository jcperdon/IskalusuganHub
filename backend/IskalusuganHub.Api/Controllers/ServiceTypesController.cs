using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[ApiController, Route("api/[controller]")]
public class ServiceTypesController(ClinicDbContext db) : ControllerBase
{
    [Authorize(Roles = "Admin,Staff"), HttpGet]
    public async Task<ActionResult<IEnumerable<ServiceType>>> GetAll([FromQuery] bool includeInactive = false) =>
        Ok(await db.ServiceTypes.AsNoTracking().Where(s => includeInactive || s.IsActive).OrderBy(s => s.Name).ToListAsync());

    [Authorize(Roles = "Admin,Staff"), HttpGet("{id:int}")]
    public async Task<ActionResult<ServiceType>> Get(int id) => await db.ServiceTypes.FindAsync(id) is { } service ? Ok(service) : NotFound();

    [Authorize(Roles = "Admin"), HttpPost]
    public async Task<ActionResult<ServiceType>> Create(ServiceTypeRequest request)
    {
        var service = new ServiceType(); service.Apply(request); db.ServiceTypes.Add(service); await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = service.Id }, service);
    }

    [Authorize(Roles = "Admin"), HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ServiceTypeRequest request)
    {
        var service = await db.ServiceTypes.FindAsync(id); if (service is null) return NotFound();
        service.Apply(request); await db.SaveChangesAsync(); return NoContent();
    }
}
