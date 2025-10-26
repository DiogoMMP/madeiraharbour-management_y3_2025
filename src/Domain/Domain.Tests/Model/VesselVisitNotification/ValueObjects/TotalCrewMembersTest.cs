namespace Domain.Tests.Model.VesselVisitNotification.ValueObjects;

using System;
using Domain.Model.VesselVisitNotification.ValueObjects;
using Xunit;

public class TotalCrewMembersTest
{
    [Fact]
    public void Constructor_Negative_Throws()
    {
        Assert.Throws<ArgumentException>(() => new TotalCrewMembers(-1));
    }

    [Fact]
    public void Add_Decrement_Increment_Work()
    {
        var t = new TotalCrewMembers(5);
        var t2 = t.Add(3);
        Assert.Equal(8, t2.Value);
        var t3 = t2.Decrement();
        Assert.Equal(7, t3.Value);
        var t4 = t3.Increment();
        Assert.Equal(8, t4.Value);
    }

    [Fact]
    public void TryCreate_Works()
    {
        Assert.True(TotalCrewMembers.TryCreate(2, out var tv));
        Assert.Equal(2, tv!.Value);
    }

    [Fact]
    public void ToString_Equals_GetHashCode_ImplicitOperator_Work()
    {
        var a = new TotalCrewMembers(3);
        var b = new TotalCrewMembers(3);
        var c = new TotalCrewMembers(4);

        // ToString
        Assert.Equal("3", a.ToString());

        // Equals typed and object
        Assert.True(a.Equals(b));
        Assert.True(a.Equals((object)b));
        Assert.False(a.Equals(c));
        Assert.False(a.Equals((object?)null));

        // GetHashCode
        Assert.Equal(3.GetHashCode(), a.GetHashCode());

        // implicit operator
        int intVal = a;
        Assert.Equal(3, intVal);
    }
}
