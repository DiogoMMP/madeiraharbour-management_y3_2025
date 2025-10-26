using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgent.ValueObjects;

namespace Domain.Repository;

public interface IShippingAgentRepository : IGenericRepository<ShippingAgent>
{
    Task<ShippingAgent?> FindById(ShippingAgentId id);
}