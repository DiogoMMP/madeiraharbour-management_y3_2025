using Domain.Model.Qualification.Entities;

namespace Domain.Factories;



public class QualificationFactory : IQualificationFactory
{
    // Creates a new Qualification instance with the provided id and name.
    public Qualification NewQualification(string id, string name)
    {
        return new Qualification(id, name);
    }
}
