using Domain.Model.VesselType.Entities;

namespace Domain.Repository
{
    /// <summary>
    /// Repository interface for managing VesselType domain entities.
    /// </summary>
    public interface IVesselTypeRepository : IGenericRepository<VesselType>
    {
        /// <summary>
        /// Retrieves all vessel types.
        /// </summary>
        /// <returns>A collection of VesselType domain entities.</returns>
        Task<IEnumerable<VesselType>> GetVesselTypesAsync();

        /// <summary>
        /// Queries a vessel type by its name.
        /// </summary>
        /// <param name="vesselTypeName">The name of the vessel type.</param>
        /// <returns>The matching VesselType or null if not found.</returns>
        Task<VesselType?> QueriesVesselTypeByName(string vesselTypeName);

        /// <summary>
        /// Queries a vessel type by its description.
        /// </summary>
        /// <param name="vesselTypeDesc">The description of the vessel type.</param>
        /// <returns>The matching VesselType or null if not found.</returns>
        Task<VesselType?> QueriesVesselTypeByDesc(string? vesselTypeDesc);

        /// <summary>
        /// Checks whether a given vessel type already exists.
        /// </summary>
        /// <param name="vesselType">The VesselType domain entity to check.</param>
        /// <returns>The existing VesselType if found; otherwise null.</returns>
        Task<VesselType?> CheckVesselTypeExist(VesselType vesselType);

        /// <summary>
        /// Adds a new vessel type.
        /// </summary>
        /// <param name="vesselType">The VesselType domain entity to add.</param>
        /// <returns>The added VesselType or null if the operation failed.</returns>
        Task<VesselType?> AddVesselType(VesselType vesselType);

        /// <summary>
        /// Updates an existing vessel type.
        /// </summary>
        /// <param name="vesselType">The VesselType domain entity with updated values.</param>
        /// <param name="errorMessages">A list to collect error messages during the update.</param>
        /// <returns>The updated VesselType or null if not found or update failed.</returns>
        Task<VesselType?> UpdateVesselType(VesselType vesselType, string originalName, List<string> errorMessages);
    }
}
