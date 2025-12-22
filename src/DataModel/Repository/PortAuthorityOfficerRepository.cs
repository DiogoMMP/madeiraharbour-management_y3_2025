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
            if (string.IsNullOrWhiteSpace(officerId)) return null;

            // Try to find a locally tracked instance first
            var tracked = _context.Set<PortAuthorityOfficerModel>().Local
                .FirstOrDefault(x =>
                    string.Equals(x.PortAuthorityOfficerId, officerId, StringComparison.OrdinalIgnoreCase) ||
                    x.Id.ToString() == officerId);
            if (tracked != null)
                return _mapper.ToDomain(tracked);

            // Normalize for case-insensitive comparison
            var normalized = officerId.Trim();

            // Try business id (case-insensitive)
            var officerDataModel = await _context.Set<PortAuthorityOfficerModel>()
                .FirstOrDefaultAsync(o =>
                    o.PortAuthorityOfficerId != null && o.PortAuthorityOfficerId.ToLower() == normalized.ToLower());

            if (officerDataModel != null)
                return _mapper.ToDomain(officerDataModel);

            // If not found, maybe the caller passed the numeric DB id
            if (long.TryParse(normalized, out var numericId))
            {
                officerDataModel = await _context.Set<PortAuthorityOfficerModel>()
                    .FirstOrDefaultAsync(o => o.Id == numericId);

                if (officerDataModel != null)
                    return _mapper.ToDomain(officerDataModel);
            }

            return null;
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
    
    /// <summary>
    /// Deletes a port authority officer by their unique identifier.
    /// </summary>
    /// <param name="officerId">The unique identifier of the port authority officer to delete.</param>
    /// <returns>True if the officer was deleted; otherwise, false.</returns>
    public async Task<bool> DeleteAsync(string officerId)
    {
        var officer = await _context.Set<PortAuthorityOfficerModel>()
            .FirstOrDefaultAsync(o => o.PortAuthorityOfficerId == officerId);
        if (officer == null)
        {
            return false;
        }

        _context.Set<PortAuthorityOfficerModel>().Remove(officer);
        await _context.SaveChangesAsync();
        return true;
    }

    /// <summary>
    /// Updates the name of a port authority officer.
    /// </summary>
    /// <param name="officerId">The unique identifier of the port authority officer.</param>
    /// <param name="newName">The new name to set for the officer.</param>
    /// <returns>True if the officer's name was updated; otherwise, false.</returns>
    public async Task<bool> UpdateNameAsync(string officerId, string newName)
    {
        var officer = await _context.Set<PortAuthorityOfficerModel>()
            .FirstOrDefaultAsync(o => o.PortAuthorityOfficerId == officerId);
        if (officer == null)
        {
            return false;
        }

        officer.Name = newName;
        _context.Set<PortAuthorityOfficerModel>().Update(officer);
        await _context.SaveChangesAsync();
        return true;
    }
}