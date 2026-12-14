using IskalusuganHub.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace IskalusuganHub.Api.Data;

public class ClinicDbContext(DbContextOptions<ClinicDbContext> options) : DbContext(options)
{
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<StaffMember> StaffMembers => Set<StaffMember>();
    public DbSet<ServiceType> ServiceTypes => Set<ServiceType>();
    public DbSet<Consultation> Consultations => Set<Consultation>();
    public DbSet<Medicine> Medicines => Set<Medicine>();
    public DbSet<MedicineDispense> MedicineDispenses => Set<MedicineDispense>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Consultation>().HasIndex(x => new { x.StaffMemberId, x.ScheduledAt });
        modelBuilder.Entity<Consultation>().Property(x => x.ScheduledAt)
            .HasConversion(value => value.UtcTicks, value => new DateTimeOffset(value, TimeSpan.Zero));
        modelBuilder.Entity<Consultation>().Property(x => x.Status).HasConversion<string>();
        modelBuilder.Entity<Consultation>().HasOne(x => x.Patient).WithMany(x => x.Consultations).HasForeignKey(x => x.PatientId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Consultation>().HasOne(x => x.ServiceType).WithMany(x => x.Consultations).HasForeignKey(x => x.ServiceTypeId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Consultation>().HasOne(x => x.StaffMember).WithMany(x => x.Consultations).HasForeignKey(x => x.StaffMemberId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<MedicineDispense>().HasOne(x => x.Medicine).WithMany(x => x.Dispenses).HasForeignKey(x => x.MedicineId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<MedicineDispense>().HasOne(x => x.Consultation).WithMany(x => x.MedicineDispenses).HasForeignKey(x => x.ConsultationId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Patient>().HasIndex(x => new { x.LastName, x.FirstName });

        modelBuilder.Entity<ServiceType>().HasData(
            new ServiceType { Id = 1, Name = "General Consultation", Description = "General health consultation", DurationMinutes = 30, IsActive = true },
            new ServiceType { Id = 2, Name = "Blood Pressure Check", Description = "Blood pressure screening", DurationMinutes = 15, IsActive = true });
    }

    public static async Task SeedAsync(ClinicDbContext db)
    {
        if (!await db.StaffMembers.AnyAsync())
        {
            db.StaffMembers.Add(new StaffMember { FirstName = "Alex", LastName = "Santos", Role = "Nurse" });
            await db.SaveChangesAsync();
        }
        if (!await db.Medicines.AnyAsync())
        {
            db.Medicines.Add(new Medicine { Name = "Sample Tablet", Strength = "500 mg", Unit = "tablet", StockQuantity = 100,
                LowStockThreshold = 10, ExpirationDate = new DateOnly(2030, 12, 31) });
            await db.SaveChangesAsync();
        }
    }
}
