namespace Domain.Model.StorageArea.ValueObjects
{
    public enum StorageTypeEnum
    {
        Yard = 1,
        Warehouse = 2
    }

    // VALUE OBJECT
    public sealed class StorageType
    {
        public StorageTypeEnum Value { get; }

        private StorageType(StorageTypeEnum value)
        {
            Value = value;
        }

        public static StorageType FromEnum(StorageTypeEnum value)
            => new StorageType(value);

        public static StorageType FromString(string value)
        {
            if (string.IsNullOrWhiteSpace(value))
                throw new ArgumentException("Storage type cannot be empty");

            value = value.Trim().ToLowerInvariant();

            return value switch
            {
                "yard" => new StorageType(StorageTypeEnum.Yard),
                "warehouse" => new StorageType(StorageTypeEnum.Warehouse),
                _ => throw new ArgumentException($"Unknown storage type: {value}")
            };
        }

        public override bool Equals(object? obj)
            => obj is StorageType other && Value == other.Value;

        public override int GetHashCode() => Value.GetHashCode();

        public override string ToString() => Value.ToString();
    }
}