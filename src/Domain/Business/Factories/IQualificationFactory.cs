using Domain.Model.Qualification.Entities;

namespace Domain.Factories;



public interface IQualificationFactory
{
    Qualification NewQualification(string id, string name);
}