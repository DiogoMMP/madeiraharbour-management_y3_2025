namespace Domain.Model.CargoManifest.ValueObjects;

/// <summary>
/// Represents the presence or absence of a Loading Manifest.
/// </summary>
public sealed class Loading : IEquatable<Loading>
{
    /// <summary>
    /// Indicates whether the Loading Manifest is present.
    /// </summary>
    public bool IsPresent { get; }

    /// <summary>
    /// Private constructor for Loading.
    /// </summary>
    /// <param name="isPresent">
    /// Indicates whether the Loading Manifest is present.
    /// </param>
    private Loading(bool isPresent) => IsPresent = isPresent;

    /// <summary>
    /// Factory method to create a Loading instance representing presence or absence.
    /// </summary>
    /// <returns>
    /// A Loading instance indicating presence or absence.
    /// </returns>
    public static Loading Present() => new Loading(true);
    /// <summary>
    /// Factory method to create a Loading instance representing absence.
    /// </summary>
    /// <returns>
    /// A Loading instance indicating absence.
    /// </returns>
    public static Loading Absent() => new Loading(false);

    /// <summary>
    /// Returns a string representation of the Loading instance.
    /// </summary>
    /// <returns>
    /// A string indicating whether the Loading Manifest is "Present" or "Absent".
    /// </returns>
    public override string ToString() => IsPresent ? "Present" : "Absent";

    /// <summary>
    /// Determines whether the specified object is equal to the current Loading instance.
    /// </summary>
    /// <param name="obj">
    /// The object to compare with the current Loading instance.
    /// </param>
    /// <returns>
    /// True if the specified object is equal to the current Loading instance; otherwise, false.
    /// </returns>
    public override bool Equals(object? obj) => Equals(obj as Loading);
    /// <summary>
    /// Determines whether the specified Loading instance is equal to the current Loading instance.
    /// </summary>
    /// <param name="other">
    /// The Loading instance to compare with the current Loading instance.
    /// </param>
    /// <returns>
    /// True if the specified Loading instance is equal to the current Loading instance; otherwise, false.
    /// </returns>
    public bool Equals(Loading? other) => other is not null && IsPresent == other.IsPresent;
    
    /// <summary>
    /// Returns a hash code for the Loading instance.
    /// </summary>
    /// <returns>
    /// A hash code for the Loading instance.
    /// </returns>
    public override int GetHashCode() => IsPresent.GetHashCode();

    /// <summary>
    /// Implicit conversion from Loading to bool.
    /// </summary>
    /// <param name="value">
    /// The Loading instance to convert.
    /// </param>
    /// <returns>
    /// True if the Loading Manifest is present; otherwise, false.
    /// </returns>
    public static implicit operator bool(Loading? value) => value?.IsPresent ?? false;
}
