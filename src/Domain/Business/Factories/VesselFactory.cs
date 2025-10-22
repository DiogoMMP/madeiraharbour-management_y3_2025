using Domain.Model.Dock.Entities;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselType.Entities;

namespace Domain.Factories;

/// <summary>
/// Factory class for creating Qualification instances.
/// </summary>
public class VesselFactory : IVesselFactory
{
    /// <summary>
    /// Creates a new Qualification instance with the provided id and name.
    /// </summary>
    /// <param name="id">
    /// Represents the unique identifier for the Qualification.
    /// </param> 
    /// <param name="name">
    /// Represents the name of the Qualification.
    /// </param> 
    /// <returns>
    /// A new instance of the Qualification class.
    /// </returns> 
    public Vessel NewVessel(string imo, string name, int size, VesselType vesselType, Dock dockId)
    {
        return new Vessel(imo, name, size, vesselType, dockId);
    }


}