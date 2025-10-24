using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;

namespace Domain.Factories;


/// <summary>
/// Factory for creating Port Authority Officer entities.
/// </summary>
public class PortAuthorityOfficerFactory : IPortAuthorityOfficerFactory
{
    /// <summary>
    /// Creates a new Port Authority Officer.
    /// </summary>
    /// <param name="portAuthorityOfficerId">
    /// The unique identifier for the Port Authority Officer.
    /// </param>
    /// <returns>
    /// A new instance of PortAuthorityOfficer.
    /// </returns>
    public PortAuthorityOfficer NewPortAuthorityOfficer(PortAuthorityOfficerId portAuthorityOfficerId)
    {
        return new PortAuthorityOfficer(portAuthorityOfficerId);
    }
}