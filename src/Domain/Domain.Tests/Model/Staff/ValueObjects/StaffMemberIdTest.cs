namespace Domain.Tests.Model.Staff.ValueObjects;

using System;
using Xunit;
using Domain.Model.Staff.ValueObjects;

/// <summary>
/// Unit tests for the StaffMemberId value object.
/// </summary>
public class StaffMemberIdTest
{
    /// <summary>
    /// Test that the constructor succeeds with a valid NIF number.
    /// </summary>
    [Fact]
    public void Constructor_ValidNif_Succeeds()
    {
        var id = new StaffMemberId("100000002");
        Assert.Equal("100000002", id.Value);
        Assert.Equal("100000002", id.ToString());
        Assert.True(StaffMemberId.Nif("100000002"));
    }

    /// <summary>
    /// Test that the NIF validation succeeds with leading/trailing whitespace.
    /// </summary>
    [Fact]
    public void Nif_WithWhitespace_Succeeds()
    {
        // Leading/trailing whitespace should be ignored by Regex.Match and still validate
        Assert.True(StaffMemberId.Nif(" 100000002 "));
    }

    /// <summary>
    /// Test that the constructor throws an exception for invalid NIF numbers.
    /// Using Theory and InlineData to test multiple invalid cases.
    /// </summary>
    /// <param name="input">
    /// the invalid NIF number to test
    /// </param>
    [Theory]
    [InlineData("123")]              // too short
    [InlineData("012345678")]       // starts with 0
    [InlineData("100000003")]       // bad checksum
    public void Constructor_InvalidNif_Throws(string input)
    {
        Assert.False(StaffMemberId.Nif(input));
        Assert.Throws<ArgumentException>(() => new StaffMemberId(input));
    }
}