using Domain.Model.Dock.Entities;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselType.Entities;

namespace Domain.Factories;



public interface IVesselFactory
{
    Vessel NewVessel(string imo, string name, int size, VesselType vesselType, Dock? dockId, ShippingAgent shippingAgent);
}