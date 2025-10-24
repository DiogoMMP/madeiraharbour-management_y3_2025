using Domain.Model.CargoManifest.ValueObjects;

namespace Domain.Factories;

using System.Collections.Generic;
using Model.CargoManifest.Entities;
using Model.Container.Entities;
using Model.VesselVisitNotification.ValueObjects;

public class CargoManifestFactory : ICargoManifestFactory
{
    /// <summary>
    /// Create a maintenance manifest (no loading or unloading, possibly with containers)
    /// </summary>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Cargo Manifest.
    /// </param>
    /// <param name="containers">
    /// The list of Containers.
    /// </param>
    /// <returns>
    /// New Cargo Manifest
    /// </returns>
    public CargoManifest NewMaintenanceManifest(VesselVisitNotificationId vesselVisitNotificationId, List<Container>? containers)
    {
        return new CargoManifest(containers, vesselVisitNotificationId);
    }

    
    /// <summary>
    /// Create a cargo manifest with only a Loading manifest
    /// </summary>
    /// <param name="loading">
    /// The Loading Manifest.
    /// </param>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Cargo Manifest.
    /// </param>
    /// <param name="containers">
    /// The list of Containers.
    /// </param>
    /// <returns>
    /// New Cargo Manifest
    /// </returns>
    public CargoManifest NewLoadingManifest(Loading? loading, VesselVisitNotificationId vesselVisitNotificationId, List<Container>? containers)
    {
        return new CargoManifest(loading, containers, vesselVisitNotificationId);
    }

    /// <summary>
    /// Create a cargo manifest with only an Unloading manifest
    /// </summary>
    /// <param name="unloading">
    /// The Unloading Manifest.
    /// </param>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Cargo Manifest.
    /// </param>
    /// <param name="containers">
    /// The list of Containers.
    /// </param>
    /// <returns>
    /// New Cargo Manifest
    /// </returns>
    public CargoManifest NewUnloadingManifest(Unloading? unloading, VesselVisitNotificationId vesselVisitNotificationId, List<Container>? containers)
    {
        return new CargoManifest(unloading, containers, vesselVisitNotificationId);
    }

    /// <summary>
    /// Create a cargo manifest with both Loading and Unloading manifests
    /// </summary>
    /// <param name="loading">
    /// The Loading Manifest.
    /// </param>
    /// <param name="unloading">
    /// The Unloading Manifest.
    /// </param>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Cargo Manifest.
    /// </param>
    /// <param name="containers">
    /// The list of Containers.
    /// </param>
    /// <returns>
    /// New Cargo Manifest
    /// </returns>
    public CargoManifest NewLoadingAndUnloadingManifest(Loading? loading, Unloading? unloading, VesselVisitNotificationId vesselVisitNotificationId, List<Container>? containers)
    {
        return new CargoManifest(loading, unloading, containers, vesselVisitNotificationId);
    }
}