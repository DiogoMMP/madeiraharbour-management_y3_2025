namespace Bootstrap.Seeder.DataInject;

using System;
using System.Linq;
using DataModel.Model;
using DataModel.Repository;

public static class QualificationInjector
{
    public static void Seed(DatabaseContext ctx)
    {
        if (!ctx.Qualifications.Any())
        {
            Console.WriteLine("\nSeeding Qualifications...\n");

            var q1 = new QualificationDataModel { QualificationId = "QP1", QualificationName = "Operator one" };
            var q2 = new QualificationDataModel { QualificationId = "QENG1", QualificationName = "Engineer one" };
            var q3 = new QualificationDataModel { QualificationId = "QMGR1", QualificationName = "Manager one" };

            ctx.Qualifications.AddRange(q1, q2, q3);
            ctx.SaveChanges();
        }
    }
}
