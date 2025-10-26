namespace DataModel.Model;

using DataModel.DTO;
using System.Linq;
using Domain.Model.CargoManifest.Entities;

/// <summary>
/// Persistence model for a cargo manifest.
/// </summary>
public class CargoManifestModel
{
    /// <summary>
    /// Primary key for the CargoManifest (DB id)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Indicates if cargo is being loaded.
    /// </summary>
    public bool Loading { get; set; }
    
    /// <summary>
    /// Indicates if cargo is being unloaded.
    /// </summary>
    public bool Unloading { get; set; }
    
    /// <summary>
    /// List of containers in the cargo manifest.
    /// </summary>
    public List<ContainerModel> Containers { get; set; } = new List<ContainerModel>();

    /// <summary>
    /// Foreign key to the owning VesselVisitNotificationModel (dependent side of one-to-one)
    /// </summary>
    public long VesselVisitNotificationId { get; set; }

    /// <summary>
    /// Navigation back to owning VesselVisitNotification (optional)
    /// </summary>
    public VesselVisitNotificationModel? VesselVisitNotification { get; set; }

    /// <summary>
    /// Protected parameterless constructor for ORM or serialization purposes.
    /// </summary>
    protected CargoManifestModel() { }

    /// <summary>
    /// Constructs a CargoManifestModel from a CargoManifest domain entity.
    /// </summary>
    /// <param name="domain">
    /// The CargoManifest domain entity to construct the model from.
    /// </param>
    public CargoManifestModel(CargoManifest domain)
    {
        Loading = domain.GetLoading().IsPresent;
        Unloading = domain.GetUnloading().IsPresent;
        Containers = domain.GetContainers().Select(c => new ContainerModel(c)).ToList();
    }
}
