using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Factories;

public interface IPortAuthorityOfficerFactory
{
    public PortAuthorityOfficer NewPortAuthorityOfficer(PortAuthorityOfficerId portAuthorityOfficerId, Name name);
}