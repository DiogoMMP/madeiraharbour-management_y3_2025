namespace Domain.Model.Staff.Entities;

using System;
using System.ComponentModel.DataAnnotations;
using Shared;
using ValueObjects;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.Qualification.Entities;


/// <summary>
/// Represents a staff member with properties for StaffMemberId, StaffMemberStatus, Name, QualificationsList, AssignedPhysicalResource, Email, PhoneNumber, and OperationalWindow.
/// </summary>
public class Staff
{
    /// <summary>
    /// For persistence only
    /// </summary>
    public long Id { get; set; }
    
    /// <summary>
    /// StaffMemberId is the unique identifier for a staff member.
    /// </summary>
    [Key]
    public StaffMemberId StaffMemberId { get; private set; } = null!;
    
    /// <summary>
    /// Staff Member's status.
    /// </summary>
    public StaffMemberStatus StaffMemberStatus { get; private set; }
    
    /// <summary>
    /// Name of the Staff member.
    /// </summary>
    public Name Name { get; set; } = null!;
    
    /// <summary>
    /// List of operations assigned to the staff member.
    /// </summary>
    public List<Qualification> QualificationsList { get; private set; } = new List<Qualification>();
    
    /// <summary>
    /// The assigned physical resource to the staff member.
    /// </summary>
    public PhysicalResource? AssignedPhysicalResource { get; private set; }
    
    /// <summary>
    /// Email of the staff member.
    /// </summary>
    public Email Email { get; private set; } = null!;
    
    /// <summary>
    /// Phone number of the staff member.
    /// </summary>
    public PhoneNumber PhoneNumber { get; private set; } = null!;
    
    /// <summary>
    /// Operational window of the staff member.
    /// </summary>
    public OperationalWindow? OperationalWindow { get; private set; }

    /// <summary>
    /// Empty constructor for ORM tools
    /// </summary>
    private Staff() { }
    
    /// <summary>
    /// Constructor that initializes the Staff object with the provided required details.
    /// The following parameters are mandatory: <c>staffMemberId</c>, <c>name</c>, <c>email</c>, <c>phoneNumber</c>.
    /// Other properties (qualifications, assigned resource, operational window) are optional and can be set after creation.
    /// The staff member status is initialized to <see cref="StaffMemberStatus.Available"/> by default.
    /// </summary>
    /// <param name="staffMemberId">
    /// id of the staff member
    /// </param>
    /// <param name="name">
    /// name of the staff member
    /// </param>
    /// <param name="email">
    /// email of the staff member
    /// </param>
    /// <param name="phoneNumber">
    /// phone number of the staff member
    /// </param>
    public Staff (StaffMemberId staffMemberId, Name name, Email email, PhoneNumber phoneNumber)
    {
        if (staffMemberId == null) throw new ArgumentNullException(nameof(staffMemberId));
        if (name == null) throw new ArgumentNullException(nameof(name));
        if (email == null) throw new ArgumentNullException(nameof(email));
        if (phoneNumber == null) throw new ArgumentNullException(nameof(phoneNumber));

        StaffMemberId = staffMemberId;
        Name = name;
        Email = email;
        PhoneNumber = phoneNumber;
        StaffMemberStatus = StaffMemberStatus.Available;
    }
    
    /// <summary>
    /// Method that assigns a physical resource to the staff member.
    /// </summary>
    /// <param name="physicalResource">
    /// the physical resource to assign
    /// </param>
    public void AssignPhysicalResource(PhysicalResource? physicalResource)
    {
        AssignedPhysicalResource = physicalResource;
    }
    
    /// <summary>
    /// Method that unassigns the physical resource from the staff member.
    /// </summary>
    public void UnassignPhysicalResource()
    {
        AssignedPhysicalResource = null;
    }
    
    /// <summary>
    /// Method that assigns a list of qualifications to the staff member.
    /// </summary>
    /// <param name="qualifications">
    /// the list of qualifications to assign
    /// </param>
    public void AssignQualifications(List<Qualification> qualifications)
    {
        QualificationsList = qualifications;
    }
    
    /// <summary>
    /// Method that removes a list of qualifications from the staff member.
    /// </summary>
    /// <param name="qualificationsToRemove">
    /// the list of qualifications to remove
    /// </param>
    public void UnassignQualifications(List<Qualification> qualificationsToRemove)
    {
        foreach (var qualification in qualificationsToRemove)
        {
            QualificationsList.Remove(qualification);
        }
    }

    /// <summary>
    /// Method that assigns a qualification to the staff member.
    /// </summary>
    /// <param name="qualification">
    /// the qualification to assign
    /// </param>
    public void AssignQualification(Qualification qualification)
    {
        QualificationsList.Add(qualification);
    }
    
    /// <summary>
    /// Method that changes the status of the staff member.
    /// </summary>
    /// <param name="newStatus">
    /// the new status to set
    /// </param>
    public void ChangeStatus(StaffMemberStatus newStatus)
    {
        StaffMemberStatus = newStatus;
    }
    
    /// <summary>
    /// Method that changes the name of the staff member.
    /// </summary>
    /// <param name="newName">
    /// the new name to set
    /// </param>
    public void ChangeName(Name newName)
    {
        Name = newName;
    }
    
    /// <summary>
    /// Method that changes the email of the staff member.
    /// </summary>
    /// <param name="newEmail">
    /// the new email to set
    /// </param>
    public void ChangeEmail(Email newEmail)
    {
        Email = newEmail;
    }
    
    /// <summary>
    /// Method that changes the phone number of the staff member.
    /// </summary>
    /// <param name="newPhoneNumber">
    /// the new phone number to set
    /// </param>
    public void ChangePhoneNumber(PhoneNumber newPhoneNumber)
    {
        PhoneNumber = newPhoneNumber;
    }
    
    /// <summary>
    /// Method that assigns the operational window of the staff member.
    /// </summary>
    /// <param name="newOperationalWindow">
    /// the new operational window to set
    /// </param>
    public void AssignOperationalWindow(OperationalWindow newOperationalWindow)
    {
        OperationalWindow = newOperationalWindow;
    }
    
    
    /// <summary>
    /// Method that unassigns the operational window of the staff member.
    /// </summary>
    public void UnassignOperationalWindow()
    {
        OperationalWindow = null;
    }
    
    /// <summary>
    /// Method that returns the phone number of the staff member.
    /// </summary>
    /// <returns>
    /// Returns the phone number of the staff member.
    /// </returns>
    public PhoneNumber GetPhoneNumber()
    {
        return PhoneNumber;
    }
    
    /// <summary>
    /// Method that returns the email of the staff member.
    /// </summary>
    /// <returns>
    /// Returns the email of the staff member.
    /// </returns>
    public Email GetEmail()
    {
        return Email;
    }
    
    
    /// <summary>
    /// Method that returns the operational window of the staff member.
    /// </summary>
    /// <returns>
    /// Returns the operational window of the staff member.
    /// </returns>
    public OperationalWindow? GetOperationalWindow()
    {
        return OperationalWindow;
    }
    
    /// <summary>
    /// Method that returns the list of qualifications of the staff member.
    /// </summary>
    /// <returns>
    /// Returns the list of qualifications of the staff member.
    /// </returns>
    public List<Qualification> GetQualificationsList()
    {
        return QualificationsList;
    }
    
    /// <summary>
    /// Method that returns the assigned physical resource of the staff member.
    /// </summary>
    /// <returns>
    /// Returns the assigned physical resource of the staff member, or null if none is assigned.
    /// </returns>
    public PhysicalResource? GetAssignedPhysicalResource()
    {
        return AssignedPhysicalResource;
    }
    
    /// <summary>
    /// Method that returns the status of the staff member.
    /// </summary>
    /// <returns>
    /// Returns the status of the staff member.
    /// </returns>
    public StaffMemberStatus GetStaffMemberStatus()
    {
        return StaffMemberStatus;
    }
    
    
    /// <summary>
    /// Method that returns the name of the staff member.
    /// </summary>
    /// <returns>
    /// Returns the name of the staff member.
    /// </returns>
    public Name GetName()
    {
        return Name;
    }
    
    /// <summary>
    /// Method that returns the ID of the staff member.
    /// </summary>
    /// <returns>
    /// Returns the ID of the staff member.
    /// </returns>
    public StaffMemberId GetStaffMemberId()
    {
        return StaffMemberId;
    }
}