namespace Domain.Model.Container.ValueObjects
{
    /// <summary>
    /// Enum representing the type of cargo in a container.
    /// </summary>
    public enum CargoTypeEnum
    {
        Regular = 1,
        Dangerous = 2
    }

    /// <summary>
    /// Value Object for CargoType.
    /// </summary>
    public sealed class CargoType
    {
        /// <summary>
        /// The underlying enum value.
        /// </summary>
        public CargoTypeEnum Value { get; }

        private CargoType(CargoTypeEnum value)
        {
            Value = value;
        }

        /// <summary>
        /// Creates a CargoType from the enum.
        /// </summary>
        public static CargoType FromEnum(CargoTypeEnum value)
            => new CargoType(value);

        /// <summary>
        /// Creates a CargoType from a string.
        /// </summary>
        public static CargoType FromString(string value)
        {
            if (string.IsNullOrWhiteSpace(value))
                throw new ArgumentException("Cargo type cannot be empty");

            value = value.Trim().ToLowerInvariant();

            return value switch
            {
                "regular" => new CargoType(CargoTypeEnum.Regular),
                "dangerous" => new CargoType(CargoTypeEnum.Dangerous),
                _ => throw new ArgumentException($"Unknown cargo type: {value}")
            };
        }

        public override bool Equals(object? obj)
            => obj is CargoType other && Value == other.Value;

        public override int GetHashCode() => Value.GetHashCode();

        public override string ToString() => Value.ToString();
    }
}
