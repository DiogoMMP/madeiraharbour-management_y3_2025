namespace DataModel.Model
{
    /// <summary>
    /// Data model representing vessel type information for persistence with EF Core.
    /// </summary>
    public class VesselTypeModel
    {
        /// <summary>
        /// The primary key used by EF Core for persistence only.
        /// </summary>
        public long Id { get; set; }

        /// <summary>
        /// The name of the vessel type.
        /// </summary>
        public string VesselTypeName { get; set; } = string.Empty;

        /// <summary>
        /// The description of the vessel type.
        /// </summary>
        public string Description { get; set; } = string.Empty;

        /// <summary>
        /// The capacity of the vessel type.
        /// </summary>
        public int Capacity { get; set; }

        /// <summary>
        /// The maximum number of rows for this vessel type.
        /// </summary>
        public int MaxRows { get; set; }

        /// <summary>
        /// The maximum number of bays for this vessel type.
        /// </summary>
        public int MaxBays { get; set; }

        /// <summary>
        /// The maximum number of tiers for this vessel type.
        /// </summary>
        public int MaxTiers { get; set; }

        /// <summary>
        /// Initializes a new instance of the <see cref="VesselTypeModel"/> class.
        /// Default constructor for EF Core and ORM tools.
        /// </summary>
        public VesselTypeModel() { }

        /// <summary>
        /// Initializes a new instance of the <see cref="VesselTypeModel"/> class with specified properties.
        /// </summary>
        /// <param name="vesselTypeName">The name of the vessel type.</param>
        /// <param name="description">The description of the vessel type.</param>
        /// <param name="capacity">The capacity of the vessel type.</param>
        /// <param name="maxRows">The maximum number of rows.</param>
        /// <param name="maxBays">The maximum number of bays.</param>
        /// <param name="maxTiers">The maximum number of tiers.</param>
        public VesselTypeModel(string vesselTypeName, string description, int capacity, int maxRows, int maxBays, int maxTiers)
        {
            VesselTypeName = vesselTypeName;
            Description = description;
            Capacity = capacity;
            MaxRows = maxRows;
            MaxBays = maxBays;
            MaxTiers = maxTiers;
        }
    }
}
