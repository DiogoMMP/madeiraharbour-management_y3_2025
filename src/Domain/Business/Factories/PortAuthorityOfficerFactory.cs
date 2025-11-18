using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Factories;


/// <summary>
/// Factory for creating Port Authority Officer entities.
/// </summary>
public class PortAuthorityOfficerFactory : IPortAuthorityOfficerFactory
{
    /// <summary>
    /// Creates a new Port Authority Officer with name.
    /// </summary>
    /// <param name="portAuthorityOfficerId">The officer identifier.</param>
    /// <param name="name">The officer name.</param>
    public PortAuthorityOfficer NewPortAuthorityOfficer(PortAuthorityOfficerId portAuthorityOfficerId, Name name)
    {
        return new PortAuthorityOfficer(portAuthorityOfficerId, name);
    }
}