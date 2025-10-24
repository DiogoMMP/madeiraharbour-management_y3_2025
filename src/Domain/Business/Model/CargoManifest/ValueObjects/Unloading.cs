namespace Domain.Model.CargoManifest.ValueObjects;

/// <summary>
/// Represents the presence or absence of an UnUnloading Manifest.
/// </summary>
public class Unloading : IEquatable<Unloading>
{
    /// <summary>
    /// Indicates whether the UnUnloading Manifest is present.
    /// </summary>
    public bool IsPresent { get; }

    /// <summary>
    /// Private constructor for Unloading.
    /// </summary>
    /// <param name="isPresent">
    /// Indicates whether the Unloading Manifest is present.
    /// </param>
    private Unloading(bool isPresent) => IsPresent = isPresent;

    /// <summary>
    /// Factory method to create a UnUnloading instance representing presence or absence.
    /// </summary>
    /// <returns>
    /// A Unloading instance indicating presence or absence.
    /// </returns>
    public static Unloading Present() => new Unloading(true);
    /// <summary>
    /// Factory method to create a Unloading instance representing absence.
    /// </summary>
    /// <returns>
    /// A Unloading instance indicating absence.
    /// </returns>
    public static Unloading Absent() => new Unloading(false);

    /// <summary>
    /// Returns a string representation of the Unloading instance.
    /// </summary>
    /// <returns>
    /// A string indicating whether the Unloading Manifest is "Present" or "Absent".
    /// </returns>
    public override string ToString() => IsPresent ? "Present" : "Absent";

    /// <summary>
    /// Determines whether the specified object is equal to the current Unloading instance.
    /// </summary>
    /// <param name="obj">
    /// The object to compare with the current Unloading instance.
    /// </param>
    /// <returns>
    /// True if the specified object is equal to the current Unloading instance; otherwise, false.
    /// </returns>
    public override bool Equals(object? obj) => Equals(obj as Unloading);
    /// <summary>
    /// Determines whether the specified Unloading instance is equal to the current Unloading instance.
    /// </summary>
    /// <param name="other">
    /// The Unloading instance to compare with the current Unloading instance.
    /// </param>
    /// <returns>
    /// True if the specified Unloading instance is equal to the current Unloading instance; otherwise, false.
    /// </returns>
    public bool Equals(Unloading? other) => other is not null && IsPresent == other.IsPresent;
    
    /// <summary>
    /// Returns a hash code for the Unloading instance.
    /// </summary>
    /// <returns>
    /// A hash code for the Unloading instance.
    /// </returns>
    public override int GetHashCode() => IsPresent.GetHashCode();

    /// <summary>
    /// Implicit conversion from Unloading to bool.
    /// </summary>
    /// <param name="value">
    /// The Unloading instance to convert.
    /// </param>
    /// <returns>
    /// True if the Unloading Manifest is present; otherwise, false.
    /// </returns>
    public static implicit operator bool(Unloading? value) => value?.IsPresent ?? false;
}