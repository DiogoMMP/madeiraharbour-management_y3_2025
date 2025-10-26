using DataModel.Mapper;
using DataModel.Model;
using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing Port Authority Officer entities.
/// </summary>
public class PortAuthorityOfficerRepository : GenericRepository<PortAuthorityOfficer>, IPortAuthorityOfficerRepository
{
    /// <summary>
    /// Mapper for converting between Port Authority Officer domain entities and data models.
    /// </summary>
    private readonly PortAuthorityOfficerMapper _mapper;
    
    /// <summary>
    /// Initializes a new instance of the <see cref="PortAuthorityOfficerRepository"/> class.
    /// </summary>
    /// <param name="context">The database context.</param>
    /// <param name="mapper">The mapper for Port Authority Officer entities.</param>    
    public PortAuthorityOfficerRepository(DbContext context, PortAuthorityOfficerMapper mapper) : base(context)
    {
        _mapper = mapper;
    }

    /// <summary>
    /// Retrieves all port authority officers from the database.
    /// </summary>
    /// <returns>A collection of <see cref="PortAuthorityOfficer"/> entities.</returns> 
    public async Task<IEnumerable<PortAuthorityOfficer>> GetOfficersAsync()
    {
        try
        {
            var officersDataModel = await _context.Set<PortAuthorityOfficerModel>().ToListAsync();
            return _mapper.ToDomain(officersDataModel);
        }
        catch (Exception e)
        {
            Console.WriteLine(e);
            throw;
        }
    }

    /// <summary>
    /// Retrieves a port authority officer by their unique identifier.
    /// </summary>
    /// <param name="officerId">The unique identifier of the port authority officer.</param>
    /// <returns>The <see cref="PortAuthorityOfficer"/> entity if found; otherwise, null.</returns>
    public async Task<PortAuthorityOfficer?> GetOfficerByIdAsync(string officerId)
    {
        try
        {
            var officerDataModel = await _context.Set<PortAuthorityOfficerModel>()
                .FirstOrDefaultAsync(o => o.PortAuthorityOfficerId == officerId);

            if (officerDataModel == null)
                return null;

            return _mapper.ToDomain(officerDataModel);
        }
        catch (Exception e)
        {
            Console.WriteLine(e);
            throw;
        }
    }

    /// <summary>
    /// Checks if a port authority officer exists by their unique identifier.
    /// </summary>
    /// <param name="id">The unique identifier of the port authority officer.</param>
    /// <returns>True if the officer exists; otherwise, false.</returns>
    public async Task<bool> OfficerExistsId(string id)
    {
        return await _context.Set<PortAuthorityOfficerModel>()
            .AnyAsync(o => o.PortAuthorityOfficerId == id);
    }
}