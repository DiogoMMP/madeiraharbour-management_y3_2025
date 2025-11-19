using DataModel.Repository;
using DataModel.Model;

namespace Bootstrap.Seeder.DataInject;

public static class UserInjector
{
    public static List<UserModel> Seed(DatabaseContext ctx)
    {
        if (ctx.Users.Any())
            return new List<UserModel>();

        Console.WriteLine("\nSeeding Users...\n");

        var usersToAdd = new List<UserModel>();

        // Log Operator
        var logOp = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Logistics Operator",
            Email = "logoperator3di@gmail.com",
            Role = "LogisticsOperator",
            Status = "Active"
        };
        usersToAdd.Add(logOp);

        // Shipping Agent Representative
        var shippingAgent = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Shipping Agent Representative",
            Email = "representative.apram@gmail.com",
            Role = "ShippingAgentRepresentative",
            Status = "Active"
        };
        usersToAdd.Add(shippingAgent);

        // Port Authority Officer
        var portAuth = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Port Authority Officer",
            Email = "portauthorityofficer.apram@gmail.com",
            Role = "PortAuthority",
            Status = "Active"
        };
        usersToAdd.Add(portAuth);

        // Admins
        var admin = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Diogo Pereira",
            Email = "diogopereira812@gmail.com",
            Role = "Admin",
            Status = "Active"
        };
        usersToAdd.Add(admin);

        admin = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Diogo Veiros",
            Email = "diogoveiros20@gmail.com",
            Role = "Admin",
            Status = "Active"
        };
        usersToAdd.Add(admin);

        admin = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Tiago Sampaio",
            Email = "tiagojcsampaio@gmail.com",
            Role = "Admin",
            Status = "Active"
        };
        usersToAdd.Add(admin);
        
        admin = new UserModel
        {
            UserId = Guid.NewGuid().ToString(),
            Name = "Gonçalo Faria",
            Email = "fariagoncalo05@gmail.com",
            Role = "Admin",
            Status = "Active"
        };
        usersToAdd.Add(admin);

        ctx.Users.AddRange(usersToAdd);
        ctx.SaveChanges();

        return usersToAdd;
    }
}