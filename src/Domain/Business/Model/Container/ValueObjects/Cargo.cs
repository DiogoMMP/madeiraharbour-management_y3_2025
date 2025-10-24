using System.Globalization;

namespace Domain.Model.Container.ValueObjects;

/// <summary>
/// Value object representing a quantity of cargo expressed in TEU (Twenty-foot Equivalent Unit).
/// Immutable. Use the factory method <see cref="Create"/> to construct instances.
/// </summary>
public sealed class Cargo : IEquatable<Cargo>
{
    /// <summary>
    /// Quantity expressed in TEU (can be fractional, e.g., 1.5 TEU).
    /// </summary>
    public decimal Teu { get; }

    /// <summary>
    /// Private constructor to enforce use of factory method.
    /// </summary>
    /// <param name="teu">
    /// Quantity in TEU.
    /// </param>
    private Cargo(decimal teu)
    {
        Teu = teu;
    }

    /// <summary>
    /// Creates a Cargo value object in TEU with validation.
    /// </summary>
    /// <param name="teu">
    /// Non-negative TEU quantity.
    /// </param>
    /// <returns>
    /// A new Cargo instance.
    /// </returns>
    public static Cargo Create(decimal teu)
    {
        if (teu < 0) throw new ArgumentOutOfRangeException(nameof(teu), "TEU quantity must be non-negative.");
        return new Cargo(teu);
    }

    /// <summary>
    /// Adds another Cargo to this one (both in TEU).
    /// </summary>
    /// <param name="other">
    /// The other Cargo to add.
    /// </param>
    /// <returns>
    /// A new Cargo instance representing the sum.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the other Cargo is null.
    /// </exception>
    public Cargo Add(Cargo other)
    {
        if (other is null) throw new ArgumentNullException(nameof(other));
        return new Cargo(Teu + other.Teu);
    }

    /// <summary>
    /// Subtracts another Cargo from this one (both in TEU).
    /// </summary>
    /// <param name="other">
    /// The other Cargo to subtract.
    /// </param>
    /// <returns>
    /// A new Cargo instance representing the difference.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the other Cargo is null.
    /// </exception>
    /// <exception cref="InvalidOperationException">
    /// Thrown if the resulting TEU quantity would be negative.
    /// </exception>
    public Cargo Subtract(Cargo other)
    {
        if (other is null) throw new ArgumentNullException(nameof(other));
        var result = Teu - other.Teu;
        if (result < 0) throw new InvalidOperationException("Resulting TEU quantity cannot be negative.");
        return new Cargo(result);
    }

    /// <summary>
    /// Checks if this cargo fits in a container with the given TEU capacity.
    /// </summary>
    /// <param name="containerTeuCapacity">
    /// The container's TEU capacity.
    /// </param>
    /// <returns>
    /// True if this cargo fits within the container's capacity; otherwise, false.
    /// </returns>
    /// <exception cref="ArgumentOutOfRangeException">
    /// Thrown if the container capacity is negative.
    /// </exception>
    public bool FitsIn(decimal containerTeuCapacity)
    {
        if (containerTeuCapacity < 0) throw new ArgumentOutOfRangeException(nameof(containerTeuCapacity), "Container capacity must be non-negative.");
        return Teu <= containerTeuCapacity;
    }

    /// <summary>
    /// Ensures this cargo fits in a container with the given TEU capacity.
    /// </summary>
    /// <param name="containerTeuCapacity">
    /// The container's TEU capacity.
    /// </param>
    /// <exception cref="InvalidOperationException">
    /// Thrown if this cargo exceeds the container's capacity.
    /// </exception>
    public void EnsureFits(decimal containerTeuCapacity)
    {
        if (!FitsIn(containerTeuCapacity))
            throw new InvalidOperationException($"Cargo ({Teu} TEU) exceeds container capacity ({containerTeuCapacity} TEU).");
    }

    /// <summary>
    /// Adds another Cargo to this one and ensures the result fits in the given container TEU capacity.
    /// </summary>
    /// <param name="other">
    /// The other Cargo to add.
    /// </param>
    /// <param name="containerTeuCapacity">
    /// The container's TEU capacity.
    /// </param>
    /// <returns>
    /// A new Cargo instance representing the sum.
    /// </returns>
    /// <exception cref="InvalidOperationException">
    /// Thrown if the combined cargo exceeds the container's capacity.
    /// </exception>
    public Cargo AddWithCapacity(Cargo other, decimal containerTeuCapacity)
    {
        var combined = Add(other);
        if (!combined.FitsIn(containerTeuCapacity))
            throw new InvalidOperationException($"Combined cargo ({combined.Teu} TEU) exceeds container capacity ({containerTeuCapacity} TEU).");
        return combined;
    }
    
    public Cargo Remove(Cargo other)
    {
        return Subtract(other);
    }

    /// <summary>
    /// Returns a string representation of the Cargo in TEU.
    /// </summary>
    /// <returns>
    /// A string formatted as "{TEU} TEU".
    /// </returns>
    public override string ToString() => string.Format(CultureInfo.InvariantCulture, "{0} TEU", Teu);

    /// <summary>
    /// Equality check based on TEU quantity.
    /// </summary>
    /// <param name="obj">
    /// The object to compare with.
    /// </param>
    /// <returns>
    /// True if equal; otherwise, false.
    /// </returns>
    public override bool Equals(object? obj) => Equals(obj as Cargo);

    /// <summary>
    /// Equality check based on TEU quantity.
    /// </summary>
    /// <param name="other">
    /// The other Cargo to compare with.
    /// </param>
    /// <returns></returns>
    public bool Equals(Cargo? other) => other is not null && Teu == other.Teu;

    /// <summary>
    /// Hash code based on TEU quantity.
    /// </summary>
    /// <returns>
    /// The hash code.
    /// </returns>
    public override int GetHashCode() => HashCode.Combine(Teu);

    /// <summary>
    /// Implicit conversion from Cargo to decimal (TEU).
    /// </summary>
    /// <param name="c">
    /// The Cargo instance.
    /// </param>
    /// <returns>
    /// The TEU quantity as decimal.
    /// </returns>
    public static implicit operator decimal(Cargo c) => c.Teu;
}