using Domain.Model.PortAuthorityOfficer.Entities;

namespace Domain.Repository;

public interface IPortAuthorityOfficerRepository : IGenericRepository<PortAuthorityOfficer>
{
    Task<IEnumerable<PortAuthorityOfficer>> GetOfficersAsync();
    
    Task<PortAuthorityOfficer?> GetOfficerByIdAsync(string officerId);
    
    Task<bool> OfficerExistsId(string id);
}