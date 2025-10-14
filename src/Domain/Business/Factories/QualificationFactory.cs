using Domain.Model.Qualification.Entities;

namespace Domain.Factories;

/// <summary>
/// Factory class for creating Qualification instances.
/// </summary>
public class QualificationFactory : IQualificationFactory
{
    /// <summary>
    /// Creates a new Qualification instance with the provided id and name.
    /// </summary>
    /// <param name="id">
    /// Represents the unique identifier for the Qualification.
    /// </param> 
    /// <param name="name">
    /// Represents the name of the Qualification.
    /// </param> 
    /// <returns>
    /// A new instance of the Qualification class.
    /// </returns> 
    public Qualification NewQualification(string id, string name)
    {
        return new Qualification(id, name);
    }
}
