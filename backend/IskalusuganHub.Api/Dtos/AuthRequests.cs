using System.ComponentModel.DataAnnotations;

namespace IskalusuganHub.Api.Dtos;

public record LoginRequest([Required, MaxLength(254)] string Login, [Required, MaxLength(200)] string Password);
public record PatientAccountRequest([Range(1, int.MaxValue)] int PatientId);
public record StaffAccountRequest([Range(1, int.MaxValue)] int StaffMemberId, [Required, MinLength(12), MaxLength(200)] string Password);
public record PatientPasswordChangeRequest([Required, MaxLength(200)] string CurrentPassword, [Required, MinLength(8), MaxLength(200)] string NewPassword);
public record AuthView(string Login, string Role);

public static class PasswordHashing
{
    private const int Iterations = 210_000;
    public static string Hash(string password)
    {
        var salt = System.Security.Cryptography.RandomNumberGenerator.GetBytes(16);
        var hash = System.Security.Cryptography.Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations,
            System.Security.Cryptography.HashAlgorithmName.SHA256, 32);
        return $"pbkdf2-sha256${Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public static bool Verify(string password, string stored)
    {
        var parts = stored.Split('$');
        if (parts.Length != 4 || parts[0] != "pbkdf2-sha256" || !int.TryParse(parts[1], out var iterations)
            || iterations is < 100_000 or > 1_000_000) return false;
        try
        {
            var salt = Convert.FromBase64String(parts[2]);
            var expected = Convert.FromBase64String(parts[3]);
            var actual = System.Security.Cryptography.Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations,
                System.Security.Cryptography.HashAlgorithmName.SHA256, expected.Length);
            return System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(actual, expected);
        }
        catch (FormatException) { return false; }
    }
}
