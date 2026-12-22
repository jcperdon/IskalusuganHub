using IskalusuganHub.Api.Data;
using IskalusuganHub.Api.Dtos;
using IskalusuganHub.Api.Models;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(options =>
{
    options.Cookie.Name = "IskalusuganHub.Session";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
    options.ExpireTimeSpan = TimeSpan.FromHours(8);
    options.SlidingExpiration = true;
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };
});
builder.Services.AddAuthorization();
var databasePath = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, "..", "..", "database", "iskalusugan.db"));
Directory.CreateDirectory(Path.GetDirectoryName(databasePath)!);
builder.Services.AddDbContext<ClinicDbContext>(options => options.UseSqlite(
    builder.Configuration.GetConnectionString("Clinic") ?? $"Data Source={databasePath}"));
builder.Services.AddCors(options => options.AddPolicy("Frontend", policy =>
    policy.WithOrigins(builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? ["http://localhost:5500", "http://127.0.0.1:5500", "http://localhost:5173"])
        .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ClinicDbContext>();
    await db.Database.EnsureCreatedAsync();
    await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS "PortalAccounts" (
            "Id" INTEGER NOT NULL CONSTRAINT "PK_PortalAccounts" PRIMARY KEY AUTOINCREMENT,
            "Email" TEXT NOT NULL,
            "NormalizedEmail" TEXT NOT NULL,
            "PasswordHash" TEXT NOT NULL,
            "Role" TEXT NOT NULL,
            "PatientId" INTEGER NULL,
            "StaffMemberId" INTEGER NULL,
            CONSTRAINT "FK_PortalAccounts_Patients_PatientId" FOREIGN KEY ("PatientId") REFERENCES "Patients" ("Id") ON DELETE CASCADE,
            CONSTRAINT "FK_PortalAccounts_StaffMembers_StaffMemberId" FOREIGN KEY ("StaffMemberId") REFERENCES "StaffMembers" ("Id") ON DELETE CASCADE
        );
        """
    );
    var hasStaffMemberId = await db.Database.SqlQueryRaw<int>(
        "SELECT COUNT(*) AS Value FROM pragma_table_info('PortalAccounts') WHERE name = 'StaffMemberId'").SingleAsync();
    if (hasStaffMemberId == 0)
        await db.Database.ExecuteSqlRawAsync("ALTER TABLE \"PortalAccounts\" ADD COLUMN \"StaffMemberId\" INTEGER NULL REFERENCES \"StaffMembers\" (\"Id\") ON DELETE CASCADE;");
    await db.Database.ExecuteSqlRawAsync("""
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_PortalAccounts_NormalizedEmail" ON "PortalAccounts" ("NormalizedEmail");
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_PortalAccounts_PatientId" ON "PortalAccounts" ("PatientId");
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_PortalAccounts_StaffMemberId" ON "PortalAccounts" ("StaffMemberId");
        """);
    await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS "AppointmentChangeRequests" (
            "Id" INTEGER NOT NULL CONSTRAINT "PK_AppointmentChangeRequests" PRIMARY KEY AUTOINCREMENT,
            "ConsultationId" INTEGER NOT NULL,
            "PatientId" INTEGER NOT NULL,
            "ServiceTypeId" INTEGER NOT NULL,
            "RequestedAt" INTEGER NOT NULL,
            "Reason" TEXT NULL,
            "Status" TEXT NOT NULL,
            "StaffResponse" TEXT NULL,
            "CreatedAtUtc" TEXT NOT NULL,
            "ResolvedAtUtc" TEXT NULL,
            CONSTRAINT "FK_AppointmentChangeRequests_Consultations_ConsultationId" FOREIGN KEY ("ConsultationId") REFERENCES "Consultations" ("Id") ON DELETE RESTRICT,
            CONSTRAINT "FK_AppointmentChangeRequests_Patients_PatientId" FOREIGN KEY ("PatientId") REFERENCES "Patients" ("Id") ON DELETE RESTRICT,
            CONSTRAINT "FK_AppointmentChangeRequests_ServiceTypes_ServiceTypeId" FOREIGN KEY ("ServiceTypeId") REFERENCES "ServiceTypes" ("Id") ON DELETE RESTRICT
        );
        CREATE INDEX IF NOT EXISTS "IX_AppointmentChangeRequests_ConsultationId_Status" ON "AppointmentChangeRequests" ("ConsultationId", "Status");
        """);
    await ClinicDbContext.SeedAsync(db);
    if (app.Environment.IsDevelopment())
    {
        var admin = await db.PortalAccounts.SingleOrDefaultAsync(a => a.Role == "Admin");
        if (admin is null)
        {
            admin = new PortalAccount { Role = "Admin" };
            db.PortalAccounts.Add(admin);
        }
        admin.Email = "Admin";
        admin.NormalizedEmail = "ADMIN";
        admin.PasswordHash = PasswordHashing.Hash("admin");

        var genericStaff = await db.PortalAccounts.SingleOrDefaultAsync(a => a.Role == "Staff" && a.StaffMemberId == null);
        if (genericStaff is null)
        {
            genericStaff = new PortalAccount { Role = "Staff" };
            db.PortalAccounts.Add(genericStaff);
        }
        genericStaff.Email = "Staff";
        genericStaff.NormalizedEmail = "STAFF";
        genericStaff.PasswordHash = PasswordHashing.Hash("staff");

        var patientAccounts = await db.PortalAccounts.Where(a => a.PatientId.HasValue).ToListAsync();
        foreach (var account in patientAccounts)
        {
            var patientNumber = $"PAT-{account.PatientId}";
            account.Email = patientNumber;
            account.NormalizedEmail = patientNumber;
        }

        var demoPatient = await db.Patients.SingleOrDefaultAsync(p => p.Email == "jamie.reyes@example.test");
        if (demoPatient is not null)
        {
            var patientAccount = await db.PortalAccounts.SingleOrDefaultAsync(a => a.PatientId == demoPatient.Id);
            if (patientAccount is null)
            {
                patientAccount = new PortalAccount { Role = "Patient", PatientId = demoPatient.Id };
                db.PortalAccounts.Add(patientAccount);
            }
            patientAccount.Email = demoPatient.PatientNumber;
            patientAccount.NormalizedEmail = demoPatient.PatientNumber;
            patientAccount.PasswordHash = PasswordHashing.Hash("patient1");
        }
        await db.SaveChangesAsync();
        Console.WriteLine("Development sign-ins: Admin / admin and Staff / staff.");
    }
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
var frontendPath = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, "..", "..", "frontend"));
var frontendProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(frontendPath);
app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = frontendProvider });
app.UseStaticFiles(new StaticFileOptions { FileProvider = frontendProvider });
app.UseCors("Frontend");
app.MapGet("/", () => Results.Redirect("/index.html"));
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
