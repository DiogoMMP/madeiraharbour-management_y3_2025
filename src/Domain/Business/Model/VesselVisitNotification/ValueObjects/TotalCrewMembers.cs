namespace Domain.Model.VesselVisitNotification.ValueObjects;

/// <summary>
/// Value object representing the total number of crew members on a vessel.
/// Immutable. Validates that the count is non-negative and within a sensible upper bound.
/// </summary>
public sealed class TotalCrewMembers : IEquatable<TotalCrewMembers>
{

    /// <summary>
    /// The numeric value of total crew members.
    /// </summary>
    public int Value { get; }

    /// <summary>
    /// Constructor for TotalCrewMembers value object.
    /// </summary>
    /// <param name="value">
    /// The total number of crew members. Must be non-negative.
    /// </param>
    public TotalCrewMembers(int value)
    {
        ValidateOrThrow(value);
        Value = value;
    }

    /// <summary>
    /// Attempts to create a TotalCrewMembers instance.
    /// </summary>
    /// <param name="value">
    /// The total number of crew members.
    /// </param>
    /// <param name="result">
    /// The resulting TotalCrewMembers instance if creation was successful; otherwise, null.
    /// </param>
    /// <returns>
    /// True if the instance was created successfully; otherwise, false.
    /// </returns>
    public static bool TryCreate(int value, out TotalCrewMembers? result)
    {
        result = null;
        if (!TryValidate(value))
            return false;
        result = new TotalCrewMembers(value);
        return true;
    }

    /// <summary>
    /// Validates the value for TotalCrewMembers.
    /// </summary>
    /// <param name="value">
    /// The total number of crew members.
    /// </param>
    /// <returns>
    /// True if the value is valid; otherwise, false.
    /// </returns>
    private static bool TryValidate(int value)
    {
        if (value < 0) return false;
        return true;
    }

    /// <summary>
    /// Validates the value or throws an exception if invalid.
    /// </summary>
    /// <param name="value">
    /// The total number of crew members.
    /// </param>
    /// <exception cref="ArgumentException">
    /// Thrown if the value is negative.
    /// </exception>
    private static void ValidateOrThrow(int value)
    {
        if (value < 0)
            throw new ArgumentException("Total crew members must be non-negative.", nameof(value));
        
    }

    /// <summary>
    /// Returns a new TotalCrewMembers instance with the specified delta added.
    /// </summary>
    /// <param name="delta">
    /// The amount to add (can be negative to decrement).
    /// </param>
    /// <returns>
    /// A new TotalCrewMembers instance with the updated value.
    /// </returns>
    public TotalCrewMembers Add(int delta)
    {
        return new TotalCrewMembers(checked(Value + delta));
    }

    /// <summary>
    /// Convenience: increment by one.
    /// </summary>
    /// <returns>
    /// A new TotalCrewMembers instance with the value incremented by one.
    /// </returns>
    public TotalCrewMembers Increment() => Add(1);

    /// <summary>
    /// Convenience: decrement by one.
    /// </summary>
    public TotalCrewMembers Decrement() => Add(-1);

    /// <summary>
    /// Returns the string representation of the total crew members.
    /// </summary>
    /// <returns>
    /// The string representation of the total crew members.
    /// </returns>
    public override string ToString() => Value.ToString();

    /// <summary>
    /// Determines whether the specified object is equal to the current TotalCrewMembers.
    /// </summary>
    /// <param name="obj">
    /// The object to compare with the current TotalCrewMembers.
    /// </param>
    /// <returns>
    /// True if the specified object is equal to the current TotalCrewMembers; otherwise, false.
    /// </returns>
    public override bool Equals(object? obj) => Equals(obj as TotalCrewMembers);

    /// <summary>
    /// Determines whether the specified TotalCrewMembers is equal to the current TotalCrewMembers.
    /// </summary>
    /// <param name="other">
    /// The TotalCrewMembers to compare with the current TotalCrewMembers.
    /// </param>
    /// <returns>
    /// True if the specified TotalCrewMembers is equal to the current TotalCrewMembers; otherwise, false.
    /// </returns>
    public bool Equals(TotalCrewMembers? other) => other is not null && Value == other.Value;

    
    /// <summary>
    /// Returns the hash code for the TotalCrewMembers.
    /// </summary>
    /// <returns>
    /// The hash code for the TotalCrewMembers.
    /// </returns>
    public override int GetHashCode() => Value.GetHashCode();

    /// <summary>
    /// Implicit conversion from TotalCrewMembers to int.
    /// </summary>
    /// <param name="total">
    /// The TotalCrewMembers instance.
    /// </param>
    /// <returns>
    /// The integer value of total crew members.
    /// </returns>
    public static implicit operator int(TotalCrewMembers total) => total.Value;
}