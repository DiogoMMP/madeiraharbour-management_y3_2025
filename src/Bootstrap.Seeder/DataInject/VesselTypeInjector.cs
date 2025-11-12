namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class VesselTypeInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (!ctx.VesselTypes.Any())
        {
            Console.WriteLine("\nSeeding VesselTypes...\n");

            var vt1 = new VesselTypeModel("Feeder", "Small container feeder", 1500, 10, 30, 5); ;

            var vt2 = new VesselTypeModel("Panamax", "Panamax container vessel", 10000, 25, 50, 8);

            var vt3 = new VesselTypeModel("Post-Panamax", "Post-Panamax container vessel", 18000, 30, 60, 10);

            var vt4 = new VesselTypeModel("ULCVs", "Ultra Large Container Vessels", 29400, 35, 70, 12);
            
            ctx.VesselTypes.AddRange(vt1, vt2, vt3, vt4);
            ctx.SaveChanges();
        }
    }
}
