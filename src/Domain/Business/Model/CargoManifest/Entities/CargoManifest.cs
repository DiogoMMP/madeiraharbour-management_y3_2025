namespace Domain.Model.CargoManifest.Entities;


using System.ComponentModel.DataAnnotations;
using ValueObjects;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Container.Entities;



/// <summary>
/// Represents a Cargo Manifest entity containing loading and unloading manifests.
/// </summary>
public class CargoManifest
{
    /// <summary>
    /// ORM identifier
    /// </summary>
    private long Id { get; set; }

    /// <summary>
    /// The Vessel Visit Notification Id associated with this Cargo Manifest.
    /// </summary>
    [Key]
    public VesselVisitNotificationId CargoManifestId { get; private set; }

    /// <summary>
    /// Loading Manifest (value object indicating presence/absence)
    /// </summary>
    public Loading Loading { get; private set; }
    
    /// <summary>
    /// Unloading Manifest (value object indicating presence/absence)
    /// </summary>
    public Unloading Unloading { get; private set; }
    
    /// <summary>
    /// The list of Containers (internal mutable list).
    /// </summary>
    public List<Container> Containers { get; set; } 

    /// <summary>
    /// Private constructor for ORM and for CargoManifest with no manifests
    /// </summary>
    /// <param name="containers">
    /// The list of Containers.
    /// </param>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Cargo Manifest.
    /// </param>
    public CargoManifest(List<Container>? containers, VesselVisitNotificationId vesselVisitNotificationId) {
        CargoManifestId = vesselVisitNotificationId;
        Loading = Loading.Absent();
        Unloading = Unloading.Absent();
        Containers = containers ?? new List<Container>();
    }
    
    /// <summary>
    /// Constructor for CargoManifest with both Loading and Unloading manifests
    /// </summary>
    /// <param name="loading">
    /// The Loading Manifest.
    /// </param>
    /// <param name="unloading">
    /// The Unloading Manifest.
    /// </param>
    /// <param name="containers">
    /// The list of Containers.
    /// </param>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Cargo Manifest.
    /// </param>
    public CargoManifest(Loading? loading, Unloading? unloading, List<Container>? containers, VesselVisitNotificationId vesselVisitNotificationId)
    {
        CargoManifestId = vesselVisitNotificationId;
        Loading = loading ?? Loading.Absent();
        Unloading = unloading ?? Unloading.Absent();
        Containers = containers ?? new List<Container>();
    }
    
    /// <summary>
    /// Constructor for CargoManifest with only Loading manifest
    /// </summary>
    /// <param name="loading">
    /// The Loading Manifest.
    /// </param>
    /// <param name="containers">
    /// The list of Containers.
    /// </param>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Cargo Manifest.
    /// </param>
    public CargoManifest(Loading? loading, List<Container>? containers, VesselVisitNotificationId vesselVisitNotificationId)
    {
        CargoManifestId = vesselVisitNotificationId;
        Loading = loading ?? Loading.Absent();
        Unloading = Unloading.Absent();
        Containers = containers ?? new List<Container>();
    }
    
    /// <summary>
    /// Constructor for CargoManifest with only Unloading manifest
    /// </summary>
    /// <param name="unloading">
    /// The Unloading Manifest.
    /// </param>
    /// <param name="containers">
    /// The list of Containers.
    /// </param>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Cargo Manifest.
    /// </param>
    public CargoManifest(Unloading? unloading, List<Container>? containers, VesselVisitNotificationId vesselVisitNotificationId)
    {
        CargoManifestId = vesselVisitNotificationId;
        Loading = Loading.Absent();
        Unloading = unloading ?? Unloading.Absent();
        Containers = containers ?? new List<Container>();
    }
    
    /// <summary>
    /// Get Loading Manifest
    /// </summary>
    /// <returns>
    /// Loading Manifest (value object)
    /// </returns>
    public Loading GetLoading() => Loading;
    
    /// <summary>
    /// Get Unloading Manifest
    /// </summary>
    /// <returns>
    /// Unloading Manifest (value object)
    /// </returns>
    public Unloading GetUnloading() => Unloading;
    
    /// <summary>
    /// Get Containers 
    /// </summary>
    /// <returns>
    /// List of Containers
    /// </returns>
    public List<Container> GetContainers()
    {
        // intentionally read CargoManifestId to indicate usage (used by domain/ORM)
        _ = CargoManifestId;
        return Containers;
    }
    
    /// <summary>
    /// Add a container to the manifest
    /// </summary>
    /// <param name="container">
    /// The container to add.
    /// </param>
    public void AddContainer(Container container)
    {
        if (container == null) throw new ArgumentNullException(nameof(container));
        Containers.Add(container);
    }

    /// <summary>
    /// Remove a container from the manifest
    /// </summary>
    /// <param name="container">
    /// The container to remove.
    /// </param>
    public void RemoveContainer(Container container)
    {
        if (container == null) throw new ArgumentNullException(nameof(container));
        Containers.Remove(container);
    }
    
    /// <summary>
    /// Add or replace Loading Manifest (marks loading as present)
    /// </summary>
    /// <param name="loading">
    /// The Loading Manifest (use Loading.Present() to indicate presence)
    /// </param>
    public void AddLoadingManifest(Loading? loading)
    {
        Loading = loading ?? Loading.Present();
    }
    
    /// <summary>
    /// Add or replace Unloading Manifest (marks unloading as present)
    /// </summary>
    /// <param name="unloading">
    /// The Unloading Manifest (use Unloading.Present() to indicate presence)
    /// </param>
    public void AddUnloadingManifest(Unloading? unloading)
    {
        Unloading = unloading ?? Unloading.Present();
    }

    /// <summary>
    /// Remove Loading Manifest (marks as absent)
    /// </summary>
    public void RemoveLoadingManifest()
    {
        Loading = Loading.Absent();
    }
    
    /// <summary>
    /// Remove Unloading Manifest (marks as absent)
    /// </summary>
    public void RemoveUnloadingManifest()
    {
        Unloading = Unloading.Absent();
    }
    
}