using Domain.Model.Staff.Entities;

namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object (DTO) for Staff entity
/// </summary>
public class StaffDto
{
    /// <summary>
    /// Unique identifier for the staff member
    /// </summary>
    public string StaffMemberId { get; set; } = null!;
    
    /// <summary>
    /// Name of the staff member
    /// </summary>
    public string StaffMemberName { get; set; } = null!;

    /// <summary>
    /// Email of the staff member
    /// </summary>
    public string Email { get; set; } = null!;
    
    /// <summary>
    /// Phone number of the staff member
    /// </summary>
    public string PhoneNumber { get; set; } = null!;

    /// <summary>
    /// List of qualifications for the staff member
    /// </summary>
    public List<string> QualificationsList { get; set; } = new List<string>();
    
    /// <summary>
    /// Status of the staff member
    /// </summary>
    public string StaffMemberStatus { get; set; } = null!;
    
    /// <summary>
    /// Assigned physical resource ID for the staff member
    /// </summary>
    public string? AssignedPhysicalResource { get; set; }
    
    /// <summary>
    /// Operational window for the staff member
    /// </summary>
    public Dictionary<string, string> OperationalWindow { get; set; } = new Dictionary<string, string>();
    
    
    
    /// <summary>
    /// Parameterless constructor for ORM tools
    /// </summary>
    public StaffDto() { }
    
    
    /// <summary>
    /// Constructor to initialize properties
    /// </summary>
    /// <param name="staffMemberId">
    /// Unique identifier for the staff member
    /// </param>
    /// <param name="staffMemberName">
    /// Name of the staff member
    /// </param>
    /// <param name="email">
    /// Email of the staff member
    /// </param>
    /// <param name="phoneNumber">
    /// Phone number of the staff member
    /// </param>
    /// <param name="qualificationsList">
    /// List of qualifications for the staff member
    /// </param>
    /// <param name="staffMemberStatus">
    /// Status of the staff member
    /// </param>
    /// <param name="assignedPhysicalResource">
    /// Assigned physical resource ID for the staff member
    /// </param>
    /// <param name="operationalWindow">
    /// Operational window for the staff member
    /// </param>
    public StaffDto (string staffMemberId, string staffMemberName, string email, string phoneNumber, List<string> qualificationsList, string staffMemberStatus, string? assignedPhysicalResource, Dictionary<string, string> operationalWindow)
    {
        StaffMemberId = staffMemberId;
        StaffMemberName = staffMemberName;
        Email = email;
        PhoneNumber = phoneNumber;
        QualificationsList = qualificationsList;
        StaffMemberStatus = staffMemberStatus;
        AssignedPhysicalResource = assignedPhysicalResource;
        OperationalWindow = operationalWindow;
    }

    
    

}