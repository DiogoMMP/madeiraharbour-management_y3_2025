namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using System.Collections.Generic;
using DataModel.Model;
using DataModel.Repository;

public static class StaffInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        // Track used NIFs to avoid duplicates (declare early so repair logic can use it)
        var usedNifs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        int nifSeed = 0; // starting seed for generating base-8 digits

        if (ctx.Staff.Any())
        {
            // Repair invalid existing staff entries (names containing digits or missing, phone not 9 digits)
            var existingStaff = ctx.Staff.ToList();
            int repairIdx = 1;
            foreach (var st in existingStaff)
            {
                bool nameInvalid = string.IsNullOrWhiteSpace(st.Name) || st.Name.Any(char.IsDigit);
                var digitsOnly = string.IsNullOrWhiteSpace(st.PhoneNumber) ? string.Empty : new string(st.PhoneNumber.Where(char.IsDigit).ToArray());
                bool phoneInvalid = digitsOnly.Length != 9;

                if (nameInvalid || phoneInvalid)
                {
                    // Ensure StaffId is a valid unique NIF
                    if (string.IsNullOrWhiteSpace(st.StaffId) || !IsValidNif(st.StaffId) || usedNifs.Contains(st.StaffId))
                    {
                        st.StaffId = GenerateUniqueNif(usedNifs, ref nifSeed);
                    }

                    if (nameInvalid)
                    {
                        st.Name = "Staff " + GetAlphaLabel(repairIdx);
                    }

                    if (phoneInvalid)
                    {
                        st.PhoneNumber = (910000000 + repairIdx).ToString();
                    }

                    repairIdx++;
                }
            }

            ctx.SaveChanges();
            // still continue to add missing staff below (do not return)
        }

        Console.WriteLine("\nSeeding Staff Members...\n");

        var qualifications = ctx.Qualifications.ToList();
        var physicalResources = ctx.PhysicalResources.ToList();

        // Populate usedNifs with any existing staff IDs after repair
        try
        {
            foreach (var existing in ctx.Staff.Select(s => s.StaffId))
            {
                if (!string.IsNullOrWhiteSpace(existing)) usedNifs.Add(existing);
            }
        }
        catch { /* ignore DB read issues in seeder */ }

        var staffToAdd = new List<StaffModel>();

        var s1 = new StaffModel();
        s1.StaffId = GenerateUniqueNif(usedNifs, ref nifSeed);
        s1.Name = "John Smith";
        s1.Email = "john.smith@example.com";
        // national significant number: 9 digits (no country code)
        s1.PhoneNumber = "912345678";
        s1.Status = "Available";
        if (qualifications.Any())
            s1.Qualifications.Add(qualifications.First());
        if (physicalResources.Any())
            s1.AssignedPhysicalResourceId = physicalResources.First().PhysicalResourceId;
        staffToAdd.Add(s1);

        var s2 = new StaffModel();
        s2.StaffId = GenerateUniqueNif(usedNifs, ref nifSeed);
        s2.Name = "Maria Garcia";
        s2.Email = "maria.garcia@example.com";
        s2.PhoneNumber = "934567890";
        s2.Status = "Available";
        if (qualifications.Count >= 2)
        {
            s2.Qualifications.Add(qualifications[0]);
            s2.Qualifications.Add(qualifications[1]);
        }
        else if (qualifications.Any())
        {
            s2.Qualifications.Add(qualifications.First());
        }
        staffToAdd.Add(s2);

        var s3 = new StaffModel();
        s3.StaffId = GenerateUniqueNif(usedNifs, ref nifSeed);
        s3.Name = "Alex Johnson";
        s3.Email = "alex.johnson@example.com";
        s3.PhoneNumber = "911223344";
        s3.Status = "Unavailable";
        staffToAdd.Add(s3);

        // Create 3 staff members for each crane (PhysicalResource.ResourceType == 1)
        var cranes = physicalResources.Where(p => !string.IsNullOrWhiteSpace(p.PhysicalResourceId) && p.ResourceType == 1).ToList();
        int globalIdx = 1;
        foreach (var crane in cranes)
        {
            for (int worker = 1; worker <= 3; worker++)
            {
                var s = new StaffModel();
                // generate a valid unique NIF for staff id
                s.StaffId = GenerateUniqueNif(usedNifs, ref nifSeed);
                // Name must not contain digits; use alphabetic labels per crane
                var craneLabel = GetAlphaLabel(globalIdx);
                var workerLabel = GetWorkerLabel(worker);
                s.Name = $"CraneOperator {craneLabel} {workerLabel}"; // no special chars that could fail validation
                s.Email = $"operator.{craneLabel.ToLowerInvariant()}.{workerLabel.ToLowerInvariant()}@example.com";
                // Phone must be 9 digits (national significant number). Use 91xxxxxxx range with incremental suffix
                s.PhoneNumber = (910000000 + globalIdx).ToString();
                s.Status = "Available";
                s.AssignedPhysicalResourceId = crane.PhysicalResourceId;
                if (qualifications.Any()) s.Qualifications.Add(qualifications.First());
                staffToAdd.Add(s);
                globalIdx++;
            }
        }

        ctx.Staff.AddRange(staffToAdd);
        ctx.SaveChanges();
    }

    // Local helper wrapper for generating unique NIFs (keeps helper inside StaffInjector as requested)
    private static string GenerateUniqueNif(HashSet<string> usedNifs, ref int seed)
    {
        var rnd = new Random(seed ^ Environment.TickCount);

        // First try deterministic candidates based on seed (keeps reproducibility)
        for (int attempt = 0; attempt < 10000; attempt++)
        {
            var candidate = GenerateNifFromSeed(seed + attempt);
            if (IsValidNif(candidate) && !usedNifs.Contains(candidate))
            {
                usedNifs.Add(candidate);
                seed = seed + attempt + 1;
                return candidate;
            }
        }

        // Fallback: random generation until unique and valid
        for (int attempt = 0; attempt < 10000; attempt++)
        {
            var candidate = GenerateRandomNif(rnd);
            if (IsValidNif(candidate) && !usedNifs.Contains(candidate))
            {
                usedNifs.Add(candidate);
                seed = (seed + rnd.Next(1, 1000)) % int.MaxValue;
                return candidate;
            }
        }

        // Last-resort: brute force by incrementing seed
        for (int attempt = 0; attempt < 1000000; attempt++)
        {
            var candidate = GenerateNifFromSeed(seed + attempt);
            if (IsValidNif(candidate) && !usedNifs.Contains(candidate))
            {
                usedNifs.Add(candidate);
                seed = seed + attempt + 1;
                return candidate;
            }
        }

        throw new InvalidOperationException("Unable to generate a unique NIF after many attempts.");
    }

    // Generates a random valid Portuguese NIF (9 digits)
    private static string GenerateRandomNif(Random rnd)
    {
        int[] allowedLeading = { 1, 2, 3, 5, 6, 8, 9 };
        var leading = allowedLeading[rnd.Next(allowedLeading.Length)];
        var rem = rnd.Next(0, 10000000); // 7 digits
        var remStr = rem.ToString().PadLeft(7, '0');
        var base8Str = leading.ToString() + remStr;

        int[] weights = { 9, 8, 7, 6, 5, 4, 3, 2 };
        int sum = 0;
        for (int i = 0; i < 8; i++) sum += weights[i] * (base8Str[i] - '0');
        int remainder = sum % 11;
        int check = 11 - remainder;
        if (check >= 10) check = 0;
        return base8Str + check.ToString();
    }

    // Validates a Portuguese NIF (9 digits) checking control digit
    private static bool IsValidNif(string nif)
    {
        if (string.IsNullOrWhiteSpace(nif) || nif.Length != 9) return false;
        if (!long.TryParse(nif, out _)) return false;
        var base8 = nif.Substring(0, 8);
        var expectedCheck = nif[8] - '0';
        int[] weights = { 9, 8, 7, 6, 5, 4, 3, 2 };
        int sum = 0;
        for (int i = 0; i < 8; i++) sum += weights[i] * (base8[i] - '0');
        int remainder = sum % 11;
        int check = 11 - remainder;
        if (check >= 10) check = 0;
        return check == expectedCheck;
    }

    // Generates a valid Portuguese NIF (9 digits) from an integer seed. The seed determines the first 8 digits.
    private static string GenerateNifFromSeed(int seed)
    {
        // Prefer realistic leading digits for individuals/companies
        int[] allowedLeading = { 1, 2, 3, 5, 6, 8, 9 };
        var absSeed = Math.Abs(seed);
        var leading = allowedLeading[absSeed % allowedLeading.Length];
        // remaining 7 digits derived from seed (ensures variability and keeps NIF 8-digit base)
        var rem = (absSeed / allowedLeading.Length) % 10000000; // 0..9999999 (7 digits)
        var remStr = rem.ToString().PadLeft(7, '0');
        var base8Str = leading.ToString() + remStr; // 8 digits
         int[] weights = { 9, 8, 7, 6, 5, 4, 3, 2 };
         int sum = 0;
         for (int i = 0; i < 8; i++) sum += weights[i] * (base8Str[i] - '0');
         int remainder = sum % 11;
         int check = 11 - remainder;
         if (check >= 10) check = 0;
         return base8Str + check.ToString();
     }

     // Generate alphabetic labels A, B, ..., Z, AA, AB, ... from 1-based index
     private static string GetAlphaLabel(int index)
     {
         if (index <= 0) return "A";
         var s = string.Empty;
         var i = index;
         while (i > 0)
         {
             i--;
             s = (char)('A' + (i % 26)) + s;
             i /= 26;
         }
         return s;
     }

     // Simple worker label selection
     private static string GetWorkerLabel(int workerIndex)
     {
         var names = new[] { "Alpha", "Bravo", "Charlie" };
         return names[(workerIndex - 1) % names.Length];
     }
}
