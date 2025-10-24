using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselType.Entities;

namespace Domain.Repository;

/// <summary>
/// Interface for Vessel repository.
/// Provides method signatures for CRUD operations and queries on Vessel entities.
/// </summary>
public interface IVesselRepository : IGenericRepository<Vessel>
{
    /// <summary>
    /// Retrieves all vessels from the repository.
    /// </summary>
    /// <returns>A collection of Vessel domain objects.</returns>
    Task<IEnumerable<Vessel>> GetAllVtList();

    /// <summary>
    /// Queries a vessel by its IMO number.
    /// </summary>
    /// <param name="imo">The IMO number of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    Task<Vessel?> QueriesVesselByImo(string imo);

    /// <summary>
    /// Queries a vessel by its name.
    /// </summary>
    /// <param name="vesselName">The name of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    Task<Vessel?> QueriesVesselByName(string vesselName);

    Task<VesselType?> QueriesVesselTypeByName(string? vesselTypeName);

    /// <summary>
    /// Queries a vessel by its operator.
    /// </summary>
    /// <param name="vesselOperator">The operator of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    Task<Vessel?> QueriesVesselByOp(string vesselOperator);

    /// <summary>
    /// Queries a dock by its ID.
    /// </summary>
    /// <param name="id">The DockId of the dock.</param>
    /// <returns>The corresponding Dock if found; otherwise null.</returns>
    Task<Dock?> QueriesDockById(DockId id);
    
    /// <summary>
    /// Queries vessels by their type name.
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type.</param>
    /// <returns>A collection of Vessel domain objects matching the type.</returns>
    /// 
    Task<IEnumerable<Vessel>> QueriesVesselsByType(string vesselTypeName);
    /// <summary>
    /// Adds a new vessel to the repository.
    /// </summary>
    /// <param name="vessel">The vessel domain object to add.</param>
    /// <returns>The persisted Vessel domain object.</returns>
    Task<Vessel?> AddVessel(Vessel vessel);

    /// <summary>
    /// Updates an existing vessel in the repository.
    /// </summary>
    /// <param name="vessel">The vessel domain object with updated data.</param>
    /// <param name="existing">The existing vessel to update.</param>
    /// <param name="errorMessages">List to collect errors during the update process.</param>
    /// <returns>The updated Vessel if successful; otherwise null.</returns>
    Task<Vessel?> UpdateVessel(Vessel vessel, Vessel existing, List<string> errorMessages);
}
    