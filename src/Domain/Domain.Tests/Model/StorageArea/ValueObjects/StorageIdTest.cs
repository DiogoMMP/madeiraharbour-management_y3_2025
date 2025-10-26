using System;
using Domain.Model.StorageArea.ValueObjects;
using Xunit;

namespace Domain.Tests.Model.StorageArea.ValueObjects;

public class StorageIdTest
{
    [Fact]
    public void StorageId_Create_ReturnsUppercaseTrimmed()
    {
        var id = StorageId.Create(" sa12345 ");
        Assert.Equal("SA12345", id.Value);
        Assert.Equal("SA12345", id.ToString());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("SA1234")]  // too short
    [InlineData("SA123456")] // too long
    [InlineData("SB12345")] // wrong prefix
    [InlineData("sa12a45")] // invalid digits
    public void StorageId_Create_Invalid_Throws(string? input)
    {
        Assert.Throws<ArgumentException>(() => StorageId.Create(input));
    }

}