namespace Domain.Model.Vessel.ValueObjects;

/// <summary>
/// Represents an IMO (International Maritime Organization) value object with official format validation.
/// </summary>
public class IMO
{
    public string Value { get; private set; }

    /// <summary>
    /// Creates a new IMO object and validates it.
    /// </summary>
    /// <param name="value">The IMO number as a string.</param>
    /// <exception cref="ArgumentException">Thrown if the IMO number is invalid.</exception>
    public IMO(string value)
    {
        Validate(value);
        Value = value;
    }

    /// <summary>
    /// Validates the IMO number format and check digit.
    /// Official format: 7 digits, last digit is a check digit.
    /// </summary>
    /// <param name="candidate">IMO string to validate.</param>
    /// <exception cref="ArgumentException">Thrown if invalid.</exception>
    private void Validate(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate))
            throw new ArgumentException("IMO cannot be null or empty.", nameof(candidate));

        if (candidate.Length != 7 || !candidate.All(char.IsDigit))
            throw new ArgumentException("IMO must consist of exactly 7 digits.", nameof(candidate));

        int checkDigit = int.Parse(candidate[6].ToString());
        int sum = 0;

        for (int i = 0; i < 6; i++)
        {
            sum += (i + 1) * (candidate[i] - '0'); // multiply digit by its position (1-based)
        }

        if (sum % 10 != checkDigit)
            throw new ArgumentException("Invalid IMO number: check digit does not match.", nameof(candidate));
    }

    /// <summary>
    /// Updates the IMO value after validation.
    /// </summary>
    /// <param name="newValue">New IMO number.</param>
    public void Update(string newValue)
    {
        Validate(newValue);
        Value = newValue;
    }

    public override string ToString() => Value;
}