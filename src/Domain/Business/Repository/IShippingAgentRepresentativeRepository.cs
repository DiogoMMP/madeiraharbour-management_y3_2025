using Domain.Model.ShippingAgentRepresentative.Entities;

namespace Domain.Repository;

public interface IShippingAgentRepresentativeRepository : IGenericRepository<ShippingAgentRepresentative>
{
    Task<IEnumerable<ShippingAgentRepresentative>> GetRepresentativesAsync();
    
    Task<ShippingAgentRepresentative?> GetRepresentativeByIdAsync(string representativeId);
    
    Task<bool> RepresentativeExistsId(string id);

    Task<bool> DeleteAsync(string userId);
    
    Task<bool> UpdateNameAsync(string userId, string newName);

}