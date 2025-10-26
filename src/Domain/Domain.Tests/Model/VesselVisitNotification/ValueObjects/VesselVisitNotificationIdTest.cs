namespace Domain.Tests.Model.VesselVisitNotification.ValueObjects;

using System;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Xunit;

public class VesselVisitNotificationIdTest
{
    [Fact]
    public void Create_And_Parse_Works()
    {
        var id = VesselVisitNotificationId.Create(2025, "APRAM", 1);
        Assert.Equal("2025-APRAM-000001", id.Value);
        Assert.True(VesselVisitNotificationId.TryParse("2025-APRAM-000001", out var parsed));
        Assert.Equal(id.Value, parsed!.Value);
        Assert.Equal(id.Value, VesselVisitNotificationId.Parse("2025-APRAM-000001").Value);
    }

    [Fact]
    public void CreateNext_UsesPortArgAndEnv_And_ThrowsWhenInvalid()
    {
        var next = VesselVisitNotificationId.CreateNext(0, "APRAM");
        Assert.NotNull(next);
        Assert.Throws<ArgumentException>(() => VesselVisitNotificationId.Create(-1, "A", 1));
        Assert.Throws<ArgumentException>(() => VesselVisitNotificationId.Create(2025, "BAD PORT!", 1));
        Assert.Throws<ArgumentException>(() => VesselVisitNotificationId.Create(2025, "APRAM", -1));
    }

    [Fact]
    public void CreateNext_WithoutEnv_Throws()
    {
        // ensure env variable is not set
        var orig = Environment.GetEnvironmentVariable("VVN_PORT_CODE");
        Environment.SetEnvironmentVariable("VVN_PORT_CODE", null);
        try
        {
            Assert.Throws<ArgumentException>(() => VesselVisitNotificationId.CreateNext(0));
        }
        finally
        {
            Environment.SetEnvironmentVariable("VVN_PORT_CODE", orig);
        }
    }

    [Fact]
    public void Equality_Operators_Work()
    {
        var a = VesselVisitNotificationId.Create(2025, "APRAM", 2);
        var b = VesselVisitNotificationId.Create(2025, "APRAM", 2);
        Assert.True(a.Equals(b));
        Assert.True(a == b);
        Assert.False(a != b);
    }
}

