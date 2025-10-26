using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Repository;

public interface IDockRepository : IGenericRepository<Dock>
{
    Task<IEnumerable<Dock>> GetDocksAsync();

    Task<Dock?> GetDockByNameAsync(DockName name);
    
    Task<Dock?> GetDockByDockIdAsync(DockId id);

    // Resolve dock by internal numeric persistence id (DB PK). Useful for assigned relationships stored as FK.
    Task<Dock?> GetDockByInternalIdAsync(long id);
    
    Task<IEnumerable<Dock>> GetDocksByVesselTypeAsync(Name vesselTypeName);
    
    Task<IEnumerable<Dock>> GetDocksByLocationAsync(Location location);

    Task<Dock> Register(Dock dock);

    Task<Dock?> Update(DockId currentDockId, Dock dock, List<string> errorMessages);

    Task<bool> DockExistsName(DockName name);

    Task<bool> DockExistsDockId(DockId id);
}