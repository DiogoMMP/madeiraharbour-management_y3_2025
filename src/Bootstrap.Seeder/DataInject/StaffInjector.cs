namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class StaffInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (ctx.Staff.Any())
            return;

        Console.WriteLine("\nSeeding Staff Members...\n");

        var qualifications = ctx.Qualifications.ToList();
        var physicalResources = ctx.PhysicalResources.ToList();

        var staffToAdd = new System.Collections.Generic.List<StaffModel>();

        var s1 = new StaffModel();
        s1.StaffId = "238520536";
        s1.Name = "John Smith";
        s1.Email = "john.smith@example.com";
        s1.PhoneNumber = "+351912345678";
        s1.Status = "Available";
        if (qualifications.Any())
            s1.Qualifications.Add(qualifications.First());
        if (physicalResources.Any())
            s1.AssignedPhysicalResourceId = physicalResources.First().PhysicalResourceId;
        staffToAdd.Add(s1);

        var s2 = new StaffModel();
        s2.StaffId = "233808299";
        s2.Name = "Maria Garcia";
        s2.Email = "maria.garcia@example.com";
        s2.PhoneNumber = "+351934567890";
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
        s3.StaffId = "217733530";
        s3.Name = "Alex Johnson";
        s3.Email = "alex.johnson@example.com";
        s3.PhoneNumber = "+351911223344";
        s3.Status = "Unavailable";
        staffToAdd.Add(s3);

        ctx.Staff.AddRange(staffToAdd);
        ctx.SaveChanges();
    }
}
