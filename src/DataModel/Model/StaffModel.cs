using Domain.Model.Staff.Entities;
using System.Linq;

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
    /// Backing numeric FK stored in the DB (keeps compatibility with existing DB schema where the column may be numeric).
    /// </summary>
    public string? AssignedPhysicalResourceId { get; set; }
    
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
    /// <param name="physicalResource">
    /// The PhysicalResourceModel associated with the staff member.
    /// </param>
    /// <param name="qualifications">
    /// The list of QualificationDataModel associated with the staff member.
    /// </param>
    public StaffModel(Staff staff, string? physicalResource, List<QualificationDataModel> qualifications)
    {
        Id = staff.Id;
        StaffId = staff.StaffMemberId.Value;
        Name = staff.Name.Value;
        Email = staff.Email.Value;
        PhoneNumber = staff.PhoneNumber.Value;
        Status = staff.StaffMemberStatus.ToString();
        AssignedPhysicalResourceId = physicalResource;
        Qualifications = qualifications;
        
        // Convert domain OperationalWindow (if any) into the data-model Dictionary<string,string>
        OperationalWindow = new Dictionary<string, string>();
        var op = staff.OperationalWindow;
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