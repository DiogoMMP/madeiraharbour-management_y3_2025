namespace DataModel.DTO;

    public class StorageAreaDto
    {
        public string StorageId { get; set; } = null!;
        
        public int Ocuppancy { get; set; } = 0!;
        
        public string StorageType { get; set; } = null!;
        
        public int Capacity { get; set; } = 0!;
        
        public string Location { get; set; } = null!;
        
        public int Rows { get; set; }
        
        public int Bays { get; set; }
        
        public int Tiers { get; set; }

        public List<string> ContainerId { get; set; } = null!;

        // Distances in meters from this storage area to docks: dockName -> meters
        public Dictionary<string, decimal> Distances { get; set; } = new Dictionary<string, decimal>();

        public StorageAreaDto(string storageId, int ocuppancy, string storageType, int capacity, string location, int rows, int bays, int tiers, List<string> containerId)
        {
            StorageId = storageId;
            Ocuppancy = ocuppancy;
            StorageType = storageType;
            Capacity = capacity;
            Location = location;
            Rows = rows;
            Bays = bays;
            Tiers = tiers;
            ContainerId = containerId;
            Distances = new Dictionary<string, decimal>();
        }
        
    }
