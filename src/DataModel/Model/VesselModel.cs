using Domain.Model.Dock.Entities;
using Domain.Model.Vessel.Entities;
using Domain.Model.VesselType.Entities;

namespace DataModel.Model
{
    /// <summary>
    /// Data model representing a Vessel entity in the database.
    /// </summary>
    public class VesselModel
    {
        /// <summary>
        /// Unique identifier for the vessel record (Database primary key).
        /// </summary>
        public long Id { get; set; }

        /// <summary>
        /// IMO (International Maritime Organization) number of the vessel.
        /// </summary>
        public string IMO { get; set; } = null!;

        /// <summary>
        /// Name of the vessel.
        /// </summary>
        public string VesselName { get; set; } = null!;

        /// <summary>
        /// Size of the vessel.
        /// </summary>
        public int Size { get; set; } = 0;

        /// <summary>
        /// Foreign key to VesselType.
        /// </summary>
        public long VesselTypeId { get; set; }

        /// <summary>
        /// Vessel type associated with this vessel.
        /// </summary>
        public VesselTypeModel VesselType { get; set; } = null!;

        /// <summary>
        /// Foreign key to Dock (nullable when vessel is not at a dock).
        /// </summary>
        public long? DockId { get; set; }

        /// <summary>
        /// Dock associated with this vessel (nullable).
        /// </summary>
        public DockDataModel? Dock { get; set; }
        
        public long OwnerId { get; set; }
        public ShippingAgentModel ShippingAgent { get; set; } = null!;

        /// <summary>
        /// Default constructor for ORM tools.
        /// </summary>
        public VesselModel() { }

        /// <summary>
        /// Copy constructor (rarely used, safe to keep).
        /// </summary>
        public VesselModel(Vessel vessel, VesselTypeModel vesselTypeModel, DockDataModel? dockDataModel, ShippingAgentModel shippingAgent)
        {
            Id = vessel.Id;
            IMO = vessel.IMO.Value;
            VesselName = vessel.VesselName.Value;
            Size = vessel.Size.teuValue;
            VesselTypeId = vesselTypeModel.Id;
            VesselType = vesselTypeModel;
            // Assign dock when available; otherwise leave null
            DockId = dockDataModel?.Id;
            Dock = dockDataModel;
            OwnerId = shippingAgent.Id;
            ShippingAgent = shippingAgent;
            
        }
    }
}
