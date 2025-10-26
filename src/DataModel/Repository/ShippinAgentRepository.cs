using DataModel.Mapper;
using DataModel.Model;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgent.ValueObjects;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;

namespace DataModel.Repository;

public class ShippingAgentRepository : GenericRepository<ShippingAgent>, IShippingAgentRepository
{
    private readonly ShippingAgentMapper _shippingAgentMapper;

    public ShippingAgentRepository(DbContext context, ShippingAgentMapper shippingAgentMapper) : base(context)
    {
        _shippingAgentMapper = shippingAgentMapper;
    }


    public async Task<ShippingAgent?> FindById(ShippingAgentId id)
    {
        var shippingAgentModel = await _context.Set<ShippingAgentModel>()
            .FirstOrDefaultAsync(d => d.ShippingAgentId == id.Value);

        if (shippingAgentModel == null)
            return null;

        return  _shippingAgentMapper.ToDomain(shippingAgentModel);
    }
}