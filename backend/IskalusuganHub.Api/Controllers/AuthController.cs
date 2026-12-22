using System.Security.Claims;
using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Controllers;

[ApiController, Route("api/auth")]
public class AuthController(ClinicDbContext db) : ControllerBase
{
    [AllowAnonymous, HttpPost("login")]
    public async Task<ActionResult<AuthView>> Login(LoginRequest request)
    {
        var normalized = request.Login.Trim().ToUpperInvariant();
        var account = await db.PortalAccounts.Include(a => a.StaffMember).SingleOrDefaultAsync(a => a.NormalizedEmail == normalized);
        if (account is null || !PasswordHashing.Verify(request.Password, account.PasswordHash))
            return Unauthorized(new { message = "Login ID or password is incorrect." });
        if (account.Role == "Staff" && account.StaffMemberId.HasValue && account.StaffMember?.IsActive != true)
            return Unauthorized(new { message = "This staff account is inactive. Contact an admin." });

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, account.Id.ToString()),
            new(ClaimTypes.Name, account.Email),
            new(ClaimTypes.Role, account.Role)
        };
        if (account.Role == "Patient") claims.Add(new Claim(ClaimTypes.Email, account.Email));
        if (account.PatientId.HasValue) claims.Add(new Claim("patient_id", account.PatientId.Value.ToString()));
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)),
            new AuthenticationProperties { IsPersistent = false, AllowRefresh = true });
        return Ok(new AuthView(account.Email, account.Role));
    }

    [Authorize, HttpGet("me")]
    public ActionResult<AuthView> Me() => Ok(new AuthView(User.FindFirstValue(ClaimTypes.Name)!, User.FindFirstValue(ClaimTypes.Role)!));

    [Authorize, HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [Authorize(Roles = "Patient"), HttpPost("change-password")]
    public async Task<IActionResult> ChangePatientPassword(PatientPasswordChangeRequest request)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var accountId))
            return Unauthorized(new { message = "Please sign in again." });
        var account = await db.PortalAccounts.SingleOrDefaultAsync(a => a.Id == accountId && a.Role == "Patient");
        if (account is null) return Unauthorized(new { message = "Please sign in again." });
        if (!PasswordHashing.Verify(request.CurrentPassword, account.PasswordHash))
            return BadRequest(new { message = "Current password is incorrect." });
        if (PasswordHashing.Verify(request.NewPassword, account.PasswordHash))
            return BadRequest(new { message = "Choose a new password different from your current password." });
        account.PasswordHash = PasswordHashing.Hash(request.NewPassword);
        await db.SaveChangesAsync();
        return Ok(new { message = "Password changed successfully." });
    }

    [Authorize(Roles = "Admin,Staff"), HttpPost("patient-accounts")]
    public async Task<IActionResult> SetPatientAccount(PatientAccountRequest request)
    {
        var patient = await db.Patients.SingleOrDefaultAsync(p => p.Id == request.PatientId);
        if (patient is null) return NotFound(new { message = "Patient was not found." });
        var loginId = patient.PatientNumber;
        var normalized = loginId.ToUpperInvariant();
        var duplicate = await db.PortalAccounts.AnyAsync(a => a.NormalizedEmail == normalized && a.PatientId != patient.Id);
        if (duplicate) return Conflict(new { message = "That patient ID is already assigned to another account. Contact an admin." });

        var account = await db.PortalAccounts.SingleOrDefaultAsync(a => a.PatientId == patient.Id);
        if (account is null)
        {
            account = new PortalAccount { Email = loginId, NormalizedEmail = normalized, Role = "Patient", PatientId = patient.Id };
            db.PortalAccounts.Add(account);
        }
        else
        {
            account.Email = loginId;
            account.NormalizedEmail = normalized;
        }
        const string temporaryPassword = "patient1";
        account.PasswordHash = PasswordHashing.Hash(temporaryPassword);
        await db.SaveChangesAsync();
        return Ok(new { patientId = patient.Id, loginId, temporaryPassword, message = "Patient sign-in created. Give these credentials to the patient." });
    }

    [Authorize(Roles = "Admin"), HttpPost("staff-accounts")]
    public async Task<IActionResult> SetStaffAccount(StaffAccountRequest request)
    {
        var staff = await db.StaffMembers.SingleOrDefaultAsync(s => s.Id == request.StaffMemberId);
        if (staff is null) return NotFound(new { message = "Staff record was not found." });
        var loginId = $"STAFF-{staff.Id:D4}";
        var normalized = loginId.ToUpperInvariant();
        var duplicate = await db.PortalAccounts.AnyAsync(a => a.NormalizedEmail == normalized && a.StaffMemberId != staff.Id);
        if (duplicate) return Conflict(new { message = "That staff ID is already used by another account." });

        var account = await db.PortalAccounts.SingleOrDefaultAsync(a => a.StaffMemberId == staff.Id);
        if (account is null)
        {
            account = new PortalAccount { Email = loginId, NormalizedEmail = normalized, Role = "Staff", StaffMemberId = staff.Id };
            db.PortalAccounts.Add(account);
        }
        else
        {
            account.Email = loginId;
            account.NormalizedEmail = normalized;
            account.Role = "Staff";
        }
        account.PasswordHash = PasswordHashing.Hash(request.Password);
        await db.SaveChangesAsync();
        return Ok(new { staffMemberId = staff.Id, loginId, message = "Staff sign-in created or password reset." });
    }
}
