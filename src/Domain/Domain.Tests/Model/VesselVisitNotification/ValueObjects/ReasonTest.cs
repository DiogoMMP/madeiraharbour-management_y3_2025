namespace Domain.Tests.Model.VesselVisitNotification.ValueObjects;

using System;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Xunit;

public class ReasonTest
{
    [Fact]
    public void Constructor_WithValidValue_SetsValue()
    {
        var r = new Reason("Valid reason");
        Assert.Equal("Valid reason", r.ToString());
    }

    [Fact]
    public void IsValid_ThrowsOnNullOrWhiteSpace()
    {
        var r = new Reason("ok");
        Assert.Throws<ArgumentException>(() => r.IsValid("   "));
    }

    [Fact]
    public void Constructor_WithInvalid_DoesNotThrowButLeavesValueNull()
    {
        var r = new Reason("   ");
        Assert.Null(r.ToString());
    }
}

