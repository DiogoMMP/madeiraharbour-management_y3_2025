using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.ShippingAgent.ValueObjects;
using Domain.Model.Vessel.Entities;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.VesselType.Entities;
using Domain.Model.VesselType.ValueObjects;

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
    Task<List<Vessel>> GetAllVtList();

    /// <summary>
    /// Queries a vessel by its IMO number.
    /// </summary>
    /// <param name="imo">The IMO number of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    Task<Vessel?> QueriesVesselByImo(IMO imo);

    /// <summary>
    /// Queries a vessel by its name.
    /// </summary>
    /// <param name="vesselName">The name of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    Task<Vessel?> QueriesVesselByName(VesselName vesselName);


    /// <summary>
    /// Queries a vessel by its operator.
    /// </summary>
    /// <param name="vesselOperator">The operator of the vessel.</param>
    /// <returns>The corresponding Vessel if found; otherwise null.</returns>
    Task<Vessel?> QueriesVesselByOp(ShippingAgentId vesselOperator);
    

    /// <summary>
    /// Queries vessels by their type name.
    /// </summary>
    /// <param name="vesselTypeName">The name of the vessel type.</param>
    /// <returns>A collection of Vessel domain objects matching the type.</returns>
    /// 
    Task<IEnumerable<Vessel?>> QueriesVesselsByType(VesselTypeName vesselTypeName);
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
    /// <param name="vesselImo">The existing vessel to update.</param>
    /// <param name="errorMessages">List to collect errors during the update process.</param>
    /// <returns>The updated Vessel if successful; otherwise null.</returns>
    Task<Vessel?> UpdateVessel(Vessel vessel, IMO vesselImo, List<string> errorMessages);
}
    