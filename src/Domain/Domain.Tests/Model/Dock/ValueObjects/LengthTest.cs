namespace Domain.Tests.Model.Dock.ValueObjects;

using System;
using Xunit;
using Domain.Model.Dock.ValueObjects;

/// <summary>
/// Unit tests for the Length value object.
/// </summary>
public class LengthTest
{
    /// <summary>
    /// Tests that creating a Length with a valid positive value works correctly.
    /// </summary>
    [Fact]
    public void Create_ShouldRoundToThreeDecimalPlaces()
    {
        var l = Length.Create(1.23456m);
        Assert.Equal(1.235m, l.Value);
    }

    /// <summary>
    /// Tests that creating a Length with a negative value throws an exception.
    /// </summary>
    [Fact]
    public void Create_Negative_ShouldThrow()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => Length.Create(-0.001m));
    }

    /// <summary>
    /// Tests equality and hash code generation for Length value objects.
    /// </summary>
    [Fact]
    public void Equality_And_HashCode()
    {
        var a = Length.Create(2.0m);
        var b = Length.Create(2m);

        Assert.True(a.Equals(b));
        Assert.True(a == b);
        Assert.False(a != b);
        Assert.Equal(a.GetHashCode(), b.GetHashCode());
    }

    /// <summary>
    /// Tests implicit conversion from Length to decimal.
    /// </summary>
    [Fact]
    public void ImplicitConversion_ToDecimal()
    {
        var l = Length.Create(3.14159m);
        decimal asDecimal = l; // implicit conversion
        Assert.Equal(3.142m, asDecimal);
    }

    /// <summary>
    /// Tests that the ToString method returns a string that can be parsed back to the same value.
    /// </summary>
    [Fact]
    public void ToString_Parse_ReturnsSameValue()
    {
        var l = Length.Create(4.5m);
        var text = l.ToString();
        var parsed = decimal.Parse(text);
        Assert.Equal(l.Value, parsed);
    }
}