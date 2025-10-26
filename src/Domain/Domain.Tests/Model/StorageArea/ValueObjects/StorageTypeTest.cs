using System;
using Domain.Model.StorageArea.ValueObjects;
using Xunit;

namespace Domain.Tests.Model.StorageArea.ValueObjects;

public class StorageTypeTest
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("invalid")]
    public void StorageType_FromString_Invalid_Throws(string? input)
    {
        Assert.Throws<ArgumentException>(() => StorageType.FromString(input!));
    }

    [Fact]
    public void StorageType_Equals_FromEnumAndFromString()
    {
        var a = StorageType.FromString("yard");
        var b = StorageType.FromEnum(StorageTypeEnum.Yard);
        Assert.Equal(a, b);
        Assert.True(a.Equals(b));
    }
}