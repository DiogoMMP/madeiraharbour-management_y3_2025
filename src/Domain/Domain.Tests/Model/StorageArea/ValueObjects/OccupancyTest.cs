using System;
using Domain.Model.StorageArea.ValueObjects;
using Xunit;

namespace Domain.Tests.Model.StorageArea.ValueObjects;

public class OccupancyTest
{
    [Fact]
    public void Ocuppancy_Negative_Throws()
    {
        Assert.Throws<ArgumentException>(() => new Ocuppancy(-1));
    }

    [Theory]
    [InlineData("yard", "Yard")]
    [InlineData("YARD", "Yard")]
    [InlineData(" warehouse ", "Warehouse")]
    public void StorageType_FromString_ParsesCorrectly(string input, string expectedToString)
    {
        var st = StorageType.FromString(input);
        Assert.Equal(expectedToString, st.ToString());
    }

}