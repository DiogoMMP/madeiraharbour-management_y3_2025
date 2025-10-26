using DataModel.Mapper;
using DataModel.Model;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing ShippingAgentRepresentative entities.
/// </summary>
public class ShippingAgentRepresentativeRepository : GenericRepository<ShippingAgentRepresentative>, IShippingAgentRepresentativeRepository
{

    /// <summary>
    /// Mapper for converting between ShippingAgentRepresentative domain entities and data models.
    /// </summary>
    private readonly ShippingAgentRepresentativeMapper _mapper;
    
    /// <summary>
    /// Initializes a new instance of the <see cref="ShippingAgentRepresentativeRepository"/> class.
    /// </summary>
    /// <param name="context">The database context.</param>
    /// <param name="mapper">The mapper for ShippingAgentRepresentative entities.</param>   
    public ShippingAgentRepresentativeRepository(DbContext context, ShippingAgentRepresentativeMapper mapper) : base(context)
    {
        _mapper = mapper;
    }

    /// <summary>
    /// Retrieves all shipping agent representatives from the database.
    /// </summary>
    /// <returns>A collection of <see cref="ShippingAgentRepresentative"/> entities.</returns>
    public async Task<IEnumerable<ShippingAgentRepresentative>> GetRepresentativesAsync()
    {
        var representativesDataModel = await _context.Set<ShippingAgentRepresentativeModel>()
            .Include(r => r.ShippingAgent)
            .ToListAsync();

        return _mapper.ToDomain(representativesDataModel);
    }

    /// <summary>
    /// Retrieves a shipping agent representative by their unique identifier.
    /// </summary>
    /// <param name="representativeId">The unique identifier of the shipping agent representative.</param>
    /// <returns>The <see cref="ShippingAgentRepresentative"/> entity if found; otherwise, null.</returns>
    public async Task<ShippingAgentRepresentative?> GetRepresentativeByIdAsync(string representativeId)
    {
        var representativeDataModel = await _context.Set<ShippingAgentRepresentativeModel>()
            .Include(r => r.ShippingAgent)
            .FirstOrDefaultAsync(o => o.ShippingAgentRepresentativeId == representativeId);

        if (representativeDataModel == null)
            return null;

        var representative = _mapper.ToDomain(representativeDataModel);
        return representative;
    }

    /// <summary>
    /// Checks if a shipping agent representative exists by their unique identifier.
    /// </summary>
    /// <param name="id">The unique identifier of the shipping agent representative.</param>
    /// <returns>True if the representative exists; otherwise, false.</returns>
    public async Task<bool> RepresentativeExistsId(string id)
    {
        var exists = await _context.Set<ShippingAgentRepresentativeModel>()
            .AnyAsync(r => r.ShippingAgentRepresentativeId == id);
        return exists;
    }
}