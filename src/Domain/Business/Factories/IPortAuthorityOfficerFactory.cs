using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;

namespace Domain.Factories;

public interface IPortAuthorityOfficerFactory
{
    public PortAuthorityOfficer NewPortAuthorityOfficer(PortAuthorityOfficerId portAuthorityOfficerId);
}