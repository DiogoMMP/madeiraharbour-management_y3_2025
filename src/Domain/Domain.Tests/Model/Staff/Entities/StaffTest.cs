// filepath: c:\LEI-SEM5-PI-2025-26-3DI-01\src\Domain\Domain.Tests\Model\Staff\Entities\StaffTest.cs

namespace Domain.Tests.Model.Staff.Entities;

using System;
using System.Collections.Generic;
using Xunit;
using Domain.Model.Staff.Entities;
using Domain.Model.Staff.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.Qualification.Entities;

/// <summary>
/// Unit tests for the Staff entity.
/// </summary>
public class StaffTest
{
    /// <summary>
    /// Helper method to create a valid Staff instance for testing.
    /// </summary>
    /// <returns>
    /// A valid Staff object.
    /// </returns>
    private static Staff CreateValidStaff()
    {
        var staffId = new StaffMemberId("100000002");
        var name = new Name("John Doe");
        var email = new Email("john.doe@example.com");
        var phone = new PhoneNumber("912345678");

        return new Staff(staffId, name, email, phone);
    }

    /// <summary>
    /// Check if the constructor initializes properties correctly with valid values.
    /// </summary>
    [Fact]
    public void Constructor_ShouldInitializeProperties()
    {
        var staff = CreateValidStaff();

        Assert.Equal("100000002", staff.GetStaffMemberId().ToString());
        Assert.Equal("John Doe", staff.GetName().ToString());
        Assert.Equal("john.doe@example.com", staff.GetEmail().ToString());
        Assert.Equal("912345678", staff.GetPhoneNumber().ToString());
        Assert.Empty( staff.GetQualificationsList());
        Assert.Null(staff.GetAssignedPhysicalResource());
        Assert.Null(staff.GetOperationalWindow());
        Assert.Equal(StaffMemberStatus.Available, staff.GetStaffMemberStatus());
    }

    /// <summary>
    /// Test assigning and unassigning a physical resource to a staff member.
    /// </summary>
    [Fact]
    public void AssignAndUnassignPhysicalResource_Works()
    {
        var staff = CreateValidStaff();
        var resource = new PhysicalResource();

        staff.AssignPhysicalResource(resource);
        Assert.NotNull(staff.GetAssignedPhysicalResource());

        staff.UnassignPhysicalResource();
        Assert.Null(staff.GetAssignedPhysicalResource());
    }

    /// <summary>
    /// Test assigning and unassigning qualifications to a staff member.
    /// </summary>
    [Fact]
    public void AssignAndUnassignQualifications_Works()
    {
        var staff = CreateValidStaff();
        var qual = new Qualification("Q1", "Cert A");
        var qual2 = new Qualification("Q2", "Cert B");

        staff.AssignQualification(qual);
        Assert.Contains(qual, staff.GetQualificationsList());

        staff.AssignQualifications(new List<Qualification> { qual2 });
        Assert.Contains(qual2, staff.GetQualificationsList());

        staff.UnassignQualifications(new List<Qualification> { qual });
        Assert.DoesNotContain(qual, staff.GetQualificationsList());
    }

    /// <summary>
    /// Test changing status and contact information of a staff member.
    /// </summary>
    [Fact]
    public void ChangeStatusAndContactInfo_Works()
    {
        var staff = CreateValidStaff();

        staff.ChangeStatus(StaffMemberStatus.Unavailable);
        Assert.Equal(StaffMemberStatus.Unavailable, staff.GetStaffMemberStatus());

        var newName = new Name("Jane Smith");
        staff.ChangeName(newName);
        Assert.Equal("Jane Smith", staff.GetName().ToString());

        var newEmail = new Email("jane.smith@example.com");
        staff.ChangeEmail(newEmail);
        Assert.Equal("jane.smith@example.com", staff.GetEmail().ToString());

        var newPhone = new PhoneNumber("212345678");
        staff.ChangePhoneNumber(newPhone);
        Assert.Equal("212345678", staff.GetPhoneNumber().ToString());
    }

    /// <summary>
    /// Test assigning and unassigning an operational window to a staff member.
    /// </summary>
    [Fact]
    public void AssignAndUnassignOperationalWindow_Works()
    {
        var staff = CreateValidStaff();

        var window = OperationalWindow.Create(null); 
        staff.AssignOperationalWindow(window);
        Assert.NotNull(staff.GetOperationalWindow());
        Assert.Equal(window, staff.GetOperationalWindow());

        staff.UnassignOperationalWindow();
        Assert.Null(staff.GetOperationalWindow());
    }
}

