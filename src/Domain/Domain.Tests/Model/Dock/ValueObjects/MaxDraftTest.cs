namespace Domain.Tests.Model.Dock.ValueObjects;

using System;
using Xunit;
using Domain.Model.Dock.ValueObjects;

/// <summary>
/// Unit tests for the MaxDraft value object.
/// </summary>
public class MaxDraftTest
{
    /// <summary>
    /// Tests that the Create method rounds the value to three decimal places.
    /// </summary>
    [Fact]
    public void Create_ShouldRoundToThreeDecimalPlaces()
    {
        var md = MaxDraft.Create(1.23456m);
        Assert.Equal(1.235m, md.Value);
    }

    /// <summary>
    /// Tests that creating a MaxDraft with a negative value throws an exception.
    /// </summary>
    [Fact]
    public void Create_Negative_ShouldThrow()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => MaxDraft.Create(-0.001m));
    }

    /// <summary>
    /// Tests equality and hash code generation for MaxDraft instances.
    /// </summary>
    [Fact]
    public void Equality_And_HashCode()
    {
        var a = MaxDraft.Create(2.0m);
        var b = MaxDraft.Create(2m);

        Assert.True(a.Equals(b));
        Assert.True(a == b);
        Assert.False(a != b);
        Assert.Equal(a.GetHashCode(), b.GetHashCode());
    }

    /// <summary>
    /// Tests the implicit conversion from MaxDraft to decimal.
    /// </summary>
    [Fact]
    public void ImplicitConversion_ToDecimal()
    {
        var md = MaxDraft.Create(3.14159m);
        decimal asDecimal = md; // implicit conversion
        Assert.Equal(3.142m, asDecimal);
    }

    /// <summary>
    /// Tests that the ToString method returns a string that can be parsed back to the same value.
    /// </summary>
    [Fact]
    public void ToString_Parse_ReturnsSameValue()
    {
        var md = MaxDraft.Create(4.5m);
        var text = md.ToString();
        var parsed = decimal.Parse(text);
        Assert.Equal(md.Value, parsed);
    }
}