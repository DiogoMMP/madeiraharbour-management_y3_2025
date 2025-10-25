using Domain.Model.Staff.Entities;

namespace DataModel.Model;

/// <summary>
/// Data model representing a staff member.
/// </summary>
public class StaffModel
{
    /// <summary>
    /// Only for persistence
    /// </summary>
    public long Id { get; set; }
    
    /// <summary>
    /// Staff ID is the unique identifier for a staff member.
    /// </summary>
    public string StaffId { get; set; } = string.Empty;
    
    /// <summary>
    /// Name of the Staff member.
    /// </summary>
    public string? Name { get; set; } = string.Empty;
    
    /// <summary>
    /// Email of the staff member.
    /// </summary>
    public string Email { get; set; } = string.Empty;
    
    /// <summary>
    /// Phone number of the staff member.
    /// </summary>
    public string PhoneNumber { get; set; } = string.Empty;
    
    /// <summary>
    /// Staff Member's status.
    /// </summary>
    public string Status { get; set; } = string.Empty;
    
    /// <summary>
    /// List of qualifications assigned to the staff member.
    /// </summary>
    public List<QualificationDataModel> Qualifications { get; set; } = new List<QualificationDataModel>();


    /// <summary>
    /// The assigned physical resource to the staff member.
    /// </summary>
    public PhysicalResourceModel? PhysicalResource { get; set; } 
    
    /// <summary>
    /// Operational window of the staff member.
    /// </summary>
    public Dictionary<string, string> OperationalWindow { get; set; } = new Dictionary<string, string>();
    
    /// <summary>
    /// Empty constructor for ORM tools
    /// </summary>
    public StaffModel() { }

    /// <summary>
    /// Constructor to initialize StaffModel from Staff entity
    /// </summary>
    /// <param name="staff">
    /// The Staff entity to convert to StaffModel
    /// </param>
    public StaffModel(Staff staff)
    {
        Id = staff.Id;
        StaffId = staff.GetStaffMemberId().Value;
        Name = staff.GetName().Value;
        Email = staff.GetEmail().Value;
        PhoneNumber = staff.GetPhoneNumber().Value;
        Status = staff.GetStaffMemberStatus().ToString();
        Qualifications = staff.GetQualificationsList()
            .Select(q => new QualificationDataModel(q))
            .ToList();
        var assignedPr = staff.GetAssignedPhysicalResource();
        PhysicalResource = assignedPr != null
            ? new PhysicalResourceModel { PhysicalResourceId = assignedPr.PhysicalResourceId.Value }
            : null;

        OperationalWindow = new Dictionary<string, string>();
        var op = staff.GetOperationalWindow();
        if (op != null)
        {
            foreach (var kv in op.Schedule)
            {
                var dayName = kv.Key.ToString();
                var intervals = kv.Value;
                if (intervals.Count == 0)
                {
                    OperationalWindow[dayName] = "n/a";
                }
                else
                {
                    var tokens = intervals.Select(iv => $"{iv.Start:hh\\:mm}-{iv.End:hh\\:mm}");
                    OperationalWindow[dayName] = string.Join(";", tokens);
                }
            }
        }
    }
}