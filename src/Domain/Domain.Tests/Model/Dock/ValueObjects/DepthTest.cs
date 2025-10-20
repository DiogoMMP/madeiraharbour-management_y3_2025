namespace Domain.Tests.Model.Dock.ValueObjects;

using System;
using Xunit;
using Domain.Model.Dock.ValueObjects;

/// <summary>
/// Unit tests for the Depth value object.
/// </summary>
public class DepthTest
{
    /// <summary>
    /// Tests that creating a Depth with a valid positive value works correctly.
    /// </summary>
    [Fact]
    public void Create_ShouldRoundToThreeDecimalPlaces()
    {
        var d = Depth.Create(1.23456m);
        Assert.Equal(1.235m, d.Value);
    }

    /// <summary>
    /// Tests that creating a Depth with a negative value throws an exception.
    /// </summary>
    [Fact]
    public void Create_Negative_ShouldThrow()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => Depth.Create(-0.001m));
    }

    /// <summary>
    /// Tests equality and hash code generation for Depth instances.
    /// </summary>
    [Fact]
    public void Equality_And_HashCode()
    {
        var a = Depth.Create(2.0m);
        var b = Depth.Create(2m);

        Assert.True(a.Equals(b));
        Assert.True(a == b);
        Assert.False(a != b);
        Assert.Equal(a.GetHashCode(), b.GetHashCode());
    }

    /// <summary>
    /// Tests the implicit conversion from Depth to decimal.
    /// </summary>
    [Fact]
    public void ImplicitConversion_ToDecimal()
    {
        var d = Depth.Create(3.14159m);
        decimal asDecimal = d; // implicit conversion
        Assert.Equal(3.142m, asDecimal);
    }

    /// <summary>
    /// Tests that the ToString method returns a parsable string representation.
    /// </summary>
    [Fact]
    public void ToString_Parse_ReturnsSameValue()
    {
        var d = Depth.Create(4.5m);
        var text = d.ToString();
        var parsed = decimal.Parse(text);
        Assert.Equal(d.Value, parsed);
    }
}