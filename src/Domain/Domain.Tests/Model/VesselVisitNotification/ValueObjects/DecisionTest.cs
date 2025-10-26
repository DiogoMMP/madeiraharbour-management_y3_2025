namespace Domain.Tests.Model.VesselVisitNotification.ValueObjects;

using System;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Domain.Model.PortAuthorityOfficer.ValueObjects;
using Xunit;

public class DecisionTest
{
    [Fact]
    public void Constructor_WithTimestamp_And_ToString_IncludesReasonWhenPresent()
    {
        var offId = new PortAuthorityOfficerId("PAO1");
        var ts = DateTimeOffset.UtcNow;
        var reason = new Reason("Bad");
        var d = new Decision(offId, ts, VVNStatus.Rejected, reason);
        var s = d.ToString();
        Assert.Contains("OfficerId:", s);
        Assert.Contains("Timestamp:", s);
        Assert.Contains("Status:", s);
        Assert.Contains("Reason:", s);
    }

    [Fact]
    public void Constructor_WithoutTimestamp_UsesUtcNow()
    {
        var offId = new PortAuthorityOfficerId("PAO2");
        var d = new Decision(offId, VVNStatus.Approved, null);
        var s = d.ToString();
        Assert.Contains(offId.ToString()!, s);
        Assert.Contains("Status: Approved", s);
    }
}

