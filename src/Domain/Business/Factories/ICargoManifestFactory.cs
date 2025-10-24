namespace Domain.Factories;

using System.Collections.Generic;
using Domain.Model.CargoManifest.Entities;
using Domain.Model.CargoManifest.ValueObjects;
using Domain.Model.Container.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;

public interface ICargoManifestFactory
{
    // Create a maintenance manifest (no loading or unloading, possibly with containers)
    public CargoManifest NewMaintenanceManifest(
        VesselVisitNotificationId vesselVisitNotificationId,
        List<Container>? containers);

    // Create a cargo manifest with only a Loading manifest
    public CargoManifest NewLoadingManifest(
        Loading? loading,
        VesselVisitNotificationId vesselVisitNotificationId,
        List<Container>? containers
    );

    // Create a cargo manifest with only an Unloading manifest
    public CargoManifest NewUnloadingManifest(
        Unloading? unloading,
        VesselVisitNotificationId vesselVisitNotificationId,
        List<Container>? containers
    );

    public CargoManifest NewLoadingAndUnloadingManifest(
        Loading? loading,
        Unloading? unloading,
        VesselVisitNotificationId vesselVisitNotificationId,
        List<Container>? containers
    );
}