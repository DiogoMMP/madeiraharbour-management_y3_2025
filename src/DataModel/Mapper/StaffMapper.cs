using DataModel.Model;
using Domain.Factories;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.Qualification.Entities;
using Domain.Model.Shared;
using Domain.Model.Staff.Entities;
using Domain.Model.Staff.ValueObjects;
using DataModel.DTO;

namespace DataModel.Mapper;

/// <summary>
/// Mapper class for converting between Staff domain entities and Staff data models.
/// </summary>
public class StaffMapper
{
    /// <summary>
    /// Factory for creating Staff domain objects.
    /// </summary>
    private readonly IStaffFactory _staffFactory;

    /// <summary>
    /// Mapper for converting Qualification data models to domain objects.
    /// </summary>
    private readonly QualificationMapper _qualificationMapper;

    /// <summary>
    /// Mapper for converting PhysicalResource data models to domain objects.
    /// </summary>
    private readonly PhysicalResourceMapper _physicalResourceMapper;

    /// <summary>
    /// Constructor for StaffMapper.
    /// </summary>
    /// <param name="staffFactory">
    /// Factory for creating Staff domain objects.
    /// </param>
    /// <param name="qualificationMapper">
    /// Mapper for converting Qualification data models to domain objects.
    /// </param>
    /// <param name="physicalResourceMapper">
    /// Mapper for converting PhysicalResource data models to domain objects.
    /// </param>
    public StaffMapper(IStaffFactory staffFactory, QualificationMapper qualificationMapper,
        PhysicalResourceMapper physicalResourceMapper)
    {
        _staffFactory = staffFactory;
        _qualificationMapper = qualificationMapper;
        _physicalResourceMapper = physicalResourceMapper;
    }

    /// <summary>
    /// Converts a StaffModel to a Staff domain entity.
    /// </summary>
    /// <param name="staffModel">
    /// The StaffModel to convert.
    /// </param>
    /// <returns>
    /// The corresponding Staff domain entity.
    /// </returns>
    public Staff? ToDomain(StaffModel staffModel)
    {
        try
        {
            StaffMemberId staffMemberId = new StaffMemberId(staffModel.StaffId);
            Name name = new Name(staffModel.Name ?? throw new InvalidOperationException("Staff name is null."));
            Email email = new Email(staffModel.Email);
            PhoneNumber phoneNumber = new PhoneNumber(staffModel.PhoneNumber);
            List<Qualification> qualifications = QualificationsList(staffModel);
            Staff staffDomain = _staffFactory.NewStaff(staffMemberId, name, email, phoneNumber);
            staffDomain.ChangeStatus(Status(staffModel.Status));
            staffDomain.AssignQualifications(qualifications);
            staffDomain.AssignPhysicalResource(_physicalResourceMapper.ToDomain(staffModel.PhysicalResource));
            var opWindow = BuildOperationalWindow(staffModel.OperationalWindow);
            if (opWindow != null)
            {
                staffDomain.AssignOperationalWindow(opWindow);
            }

            staffDomain.Id = staffModel.Id;

            return staffDomain;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"StaffMapper.ToDomain: invalid data for StaffModel (Id={staffModel.Id}): {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Converts a collection of StaffModels to a collection of Staff domain entities.
    /// </summary>
    /// <param name="staffModels">
    /// The collection of StaffModels to convert.
    /// </param>
    /// <returns>
    /// The corresponding collection of Staff domain entities.
    /// </returns>
    public IEnumerable<Staff> ToDomain(IEnumerable<StaffModel> staffModels)
    {
        List<Staff> staffList = new List<Staff>();
        foreach (var staffModel in staffModels)
        {
            var staffDomain = ToDomain(staffModel);
            if (staffDomain != null)
            {
                staffList.Add(staffDomain);
            }
            else
            {
                Console.WriteLine($"StaffMapper.ToDomain: skipped invalid StaffModel with Id={staffModel.Id}");
            }
        }

        return staffList;
    }

    /// <summary>
    /// Converts a Staff domain entity to a StaffModel.
    /// </summary>
    /// <param name="staff">
    /// The Staff domain entity to convert.
    /// </param>
    /// <returns>
    /// The corresponding StaffModel.
    /// </returns>
    public StaffModel ToModel(Staff staff)
    {
        var staffModel = new StaffModel
        {
            Id = staff.Id,
            StaffId = staff.GetStaffMemberId().Value,
            Name = staff.GetName().Value,
            Email = staff.GetEmail().Value,
            PhoneNumber = staff.GetPhoneNumber().Value,
            Status = staff.GetStaffMemberStatus().ToString(),
            PhysicalResource = _physicalResourceMapper.ToModel(staff.GetAssignedPhysicalResource()),
            Qualifications = staff.GetQualificationsList()
                .Select(q => _qualificationMapper.ToDataModel(q))
                .ToList(),
            OperationalWindow = BuildOperationalWindowModel(staff.GetOperationalWindow())
        };

        return staffModel;
    }

    /// <summary>
    /// Updates an existing StaffModel with data from a Staff domain entity.
    /// </summary>
    /// <param name="staffModel">
    /// The StaffModel to update.
    /// </param>
    /// <param name="staff">
    /// The Staff domain entity containing the updated data.
    /// </param>
    /// <returns>
    /// True if the update was successful; otherwise, false.
    /// </returns>
    public bool UpdateModel(StaffModel? staffModel, Staff? staff)
    {
        if (staffModel == null || staff == null)
            return false;

        staffModel.StaffId = staff.GetStaffMemberId().Value;
        staffModel.Name = staff.GetName().Value;
        staffModel.Email = staff.GetEmail().Value;
        staffModel.PhoneNumber = staff.GetPhoneNumber().Value;
        staffModel.Status = staff.GetStaffMemberStatus().ToString();
        staffModel.Qualifications = staff.GetQualificationsList()
            .Select(q => _qualificationMapper.ToDataModel(q))
            .ToList();
        staffModel.PhysicalResource = _physicalResourceMapper.ToModel(staff.GetAssignedPhysicalResource());
        staffModel.OperationalWindow = BuildOperationalWindowModel(staff.GetOperationalWindow());

        return true;
    }

    /// <summary>
    /// Converts a Staff domain entity to a StaffDto.
    /// </summary>
    /// <param name="staff">
    /// The Staff domain entity to convert.
    /// </param>
    /// <returns>
    /// The corresponding StaffDto.
    /// </returns>
    /// <exception cref="ArgumentNullException">
    /// Exception thrown when the staff parameter is null.
    /// </exception>
    public StaffDto ToDto(Staff? staff)
    {
        if (staff == null) throw new ArgumentNullException(nameof(staff));

        var staffId = staff.GetStaffMemberId().Value;
        var name = staff.GetName().Value;
        var email = staff.GetEmail().Value;
        var phone = staff.GetPhoneNumber().Value;
        var status = staff.GetStaffMemberStatus().ToString();

        var qualifications = new List<string>();
        var quals = staff.GetQualificationsList();

        foreach (var q in quals)
        {
            var qName = q.GetQualificationName();
            if (!string.IsNullOrWhiteSpace(qName) && !qualifications.Contains(qName, StringComparer.OrdinalIgnoreCase))
                qualifications.Add(qName);
        }

        string? assignedPhysicalResource = null;
        var pr = staff.GetAssignedPhysicalResource();
        if (pr != null) 
            assignedPhysicalResource = pr.Id.ToString();

        var opWindowDict = CreateDtoDictionary(staff);

        var dto = new StaffDto(staffId, name, email, phone, qualifications, status, assignedPhysicalResource, opWindowDict);

        return dto;
    }

    public IEnumerable<StaffDto> ToDto(IEnumerable<Staff>? staffs)
    {
        if (staffs == null) throw new ArgumentNullException(nameof(staffs));

        var dtos = new List<StaffDto>();
        foreach (var staff in staffs)
        {
            var dto = ToDto(staff);
            dtos.Add(dto);
        }

        return dtos;
    }
    
    /// <summary>
    /// Converts a StaffDto to a Staff domain entity.
    /// </summary>
    /// <param name="staffDto">
    /// The StaffDto to convert.
    /// </param>
    /// <returns>
    /// The corresponding Staff domain entity.
    /// </returns>
    public Staff ToDomain (StaffDto staffDto)
    {
        StaffMemberId staffMemberId = new StaffMemberId(staffDto.StaffMemberId);
        Name name = new Name(staffDto.StaffMemberName);
        Email email = new Email(staffDto.Email);
        PhoneNumber phoneNumber = new PhoneNumber(staffDto.PhoneNumber);
        Staff staffDomain = new Staff(staffMemberId, name, email, phoneNumber);
        staffDomain.ChangeStatus(Enum.Parse<StaffMemberStatus>(staffDto.StaffMemberStatus, ignoreCase: true));
        var opWindow = BuildOperationalWindow(staffDto.OperationalWindow);
        if (opWindow != null)
        {
            staffDomain.AssignOperationalWindow(opWindow);
        }

        return staffDomain;
    }

    /// <summary>
    /// Method to update an existing Staff domain entity with data from a StaffDto.
    /// </summary>
    /// <param name="staffDomain">
    /// The existing Staff domain entity to be updated.
    /// </param>
    /// <param name="staffDto">
    /// The StaffDto containing the updated data.
    /// </param>
    /// <returns>
    /// The updated Staff domain entity.
    /// </returns>
    public Staff UpdateToDomain(Staff staffDomain, StaffDto staffDto)
    {
        if (staffDomain == null) throw new ArgumentNullException(nameof(staffDomain));
        if (staffDto == null) throw new ArgumentNullException(nameof(staffDto));

        if (!string.IsNullOrWhiteSpace(staffDto.StaffMemberName))
            staffDomain.ChangeName(new Name(staffDto.StaffMemberName));

        if (!string.IsNullOrWhiteSpace(staffDto.Email))
            staffDomain.ChangeEmail(new Email(staffDto.Email));

        if (!string.IsNullOrWhiteSpace(staffDto.PhoneNumber))
            staffDomain.ChangePhoneNumber(new PhoneNumber(staffDto.PhoneNumber));

        if (!string.IsNullOrWhiteSpace(staffDto.StaffMemberStatus))
            staffDomain.ChangeStatus(Enum.Parse<StaffMemberStatus>(staffDto.StaffMemberStatus, ignoreCase: true));

        if (string.IsNullOrWhiteSpace(staffDto.AssignedPhysicalResource))
        {
            staffDomain.UnassignPhysicalResource();
        }
        else
        {
            if (long.TryParse(staffDto.AssignedPhysicalResource, out var prId))
            {
                var pr = new PhysicalResource();
                pr.Id = prId;
                staffDomain.AssignPhysicalResource(pr);
            }
            else
            {
                Console.WriteLine($"StaffMapper.UpdateToDomain: could not parse AssignedPhysicalResource '{staffDto.AssignedPhysicalResource}' to long.");
            }
        }

        var opWindow = BuildOperationalWindow(staffDto.OperationalWindow);
        if (opWindow != null)
        {
            staffDomain.AssignOperationalWindow(opWindow);
        }
        else
        {
            staffDomain.UnassignOperationalWindow();
        }
        

        return staffDomain;
    }
    /// <summary>
    /// Creates a dictionary representation of the operational window for a Staff entity.
    /// </summary>
    /// <param name="staff">
    /// The Staff entity whose operational window is to be converted.
    /// </param>
    /// <returns>
    /// A dictionary where each key is a day of the week and each value is a string representation of the time intervals for that day.
    /// </returns>
    private static Dictionary<string, string> CreateDtoDictionary(Staff staff)
    {
        var opWindowDict = new Dictionary<string, string>();
        var op = staff.GetOperationalWindow();
        if (op != null)
        {
            foreach (var kv in op.Schedule)
            {
                var dayName = kv.Key.ToString();
                var intervals = kv.Value;
                if (intervals.Count == 0)
                {
                    opWindowDict[dayName] = "n/a";
                }
                else
                {
                    var tokens = intervals.Select(iv => $"{iv.Start:hh\\:mm}-{iv.End:hh\\:mm}");
                    opWindowDict[dayName] = string.Join(";", tokens);
                }
            }
        }

        return opWindowDict;
    }

    /// <summary>
    ///  Converts a status string to a StaffMemberStatus enum value.
    /// </summary>
    /// <param name="statusString">
    /// The status string to convert.
    /// </param>
    /// <returns>
    /// Returns the corresponding StaffMemberStatus enum value.
    /// </returns>
    /// <exception cref="ArgumentException">
    /// Exception thrown when the status string is null, empty, or invalid.
    /// </exception>
    private StaffMemberStatus Status(string? statusString)
    {
        if (string.IsNullOrWhiteSpace(statusString))
            throw new ArgumentException("Status is null or empty.");

        if (Enum.TryParse<StaffMemberStatus>(statusString, ignoreCase: true, out var status))
            return status;

        throw new ArgumentException($"Invalid staff status value: '{statusString}'.");
    }

    /// <summary>
    /// Converts a list of QualificationModels to a list of Qualification domain entities.
    /// </summary>
    /// <param name="staffModel">
    /// The StaffModel containing the list of QualificationModels.
    /// </param>
    /// <returns>
    /// The corresponding list of Qualification domain entities.
    /// </returns>
    private List<Qualification> QualificationsList(StaffModel staffModel)
    {
        List<Qualification> qualifications = new List<Qualification>();
        foreach (var qualModel in staffModel.Qualifications)
        {
            Qualification? qualification = _qualificationMapper.ToDomain(qualModel);
            if (qualification != null)
                qualifications.Add(qualification);
        }

        return qualifications;
    }

    /// <summary>
    /// Parse the data-model OperationalWindow representation (Dictionary&lt;string, string&gt;) into a domain OperationalWindow.
    /// Expected input format per-day: key = day name (e.g. "Monday" or "Mon"), value = intervals separated by ';' where each interval is "HH:mm-HH:mm" (examples: "07:00-10:00;10:30-13:30").
    /// Empty, "n/a" or missing entries mean no intervals for that day.
    /// </summary>
    private OperationalWindow? BuildOperationalWindow(Dictionary<string, string>? opWindowModel)
    {
        if (opWindowModel == null || opWindowModel.Count == 0) return null;

        var dict = new Dictionary<DayOfWeek, List<TimeInterval>>();

        foreach (var kv in opWindowModel)
        {
            var dayKey = kv.Key.Trim();
            var value = kv.Value.Trim();

            if (string.IsNullOrWhiteSpace(dayKey)) continue;

            var day = GetDayOfWeek(dayKey);

            if (string.IsNullOrWhiteSpace(value) || string.Equals(value, "n/a", StringComparison.OrdinalIgnoreCase))
            {
                dict[day] = new List<TimeInterval>();
                continue;
            }

            var intervalTokens = value.Split(new[] { ';', ',' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(t => t.Trim())
                .Where(t => !string.IsNullOrWhiteSpace(t));

            GetIntervals(intervalTokens, day, dict);
        }

        return OperationalWindow.Create(dict.ToDictionary(kv => kv.Key, kv => (IEnumerable<TimeInterval>)kv.Value));
    }

    /// <summary>
    /// Parse interval tokens for a specific day and add them to the dictionary.
    /// </summary>
    /// <param name="intervalTokens">
    /// The collection of interval tokens to parse.
    /// </param>
    /// <param name="day">
    /// The day of the week for which the intervals are being parsed.
    /// </param>
    /// <param name="dict">
    /// The dictionary to which the parsed intervals will be added.
    /// </param>
    /// <exception cref="ArgumentException">
    /// Exception thrown when an interval token has an invalid format.
    /// </exception>
    private static void GetIntervals(IEnumerable<string> intervalTokens, DayOfWeek day,
        Dictionary<DayOfWeek, List<TimeInterval>> dict)
    {
        var intervals = new List<TimeInterval>();

        foreach (var token in intervalTokens)
        {
            var cleaned = token.Replace("from", "", StringComparison.OrdinalIgnoreCase)
                .Replace("to", "-", StringComparison.OrdinalIgnoreCase)
                .Replace("–", "-")
                .Replace("—", "-")
                .Trim();

            var parts = cleaned.Split('-', StringSplitOptions.RemoveEmptyEntries)
                .Select(p => p.Trim()).ToArray();

            if (parts.Length != 2)
                throw new ArgumentException($"Invalid interval format in OperationalWindow for day {day}: '{token}'");

            var start = TimeInterval.ParseTime(parts[0]);
            var end = TimeInterval.ParseTime(parts[1]);

            var ti = TimeInterval.Create(start, end);
            intervals.Add(ti);
        }

        dict[day] = intervals;
    }

    /// <summary>
    /// Parse a day key string into a DayOfWeek enum value.
    /// </summary>
    /// <param name="dayKey">
    /// The day key string to parse.
    /// </param>
    /// <returns>
    /// The corresponding DayOfWeek enum value.
    /// </returns>
    /// <exception cref="ArgumentException">
    /// Exception thrown when the day key is invalid.
    /// </exception>
    private static DayOfWeek GetDayOfWeek(string dayKey)
    {
        if (!Enum.TryParse<DayOfWeek>(dayKey, ignoreCase: true, out var day))
        {
            var shortName = dayKey.Length >= 3 ? dayKey.Substring(0, 3) : dayKey;
            if (!Enum.TryParse(shortName, ignoreCase: true, out day))
            {
                if (int.TryParse(dayKey, out var numericDay) && Enum.IsDefined(typeof(DayOfWeek), numericDay))
                {
                    day = (DayOfWeek)numericDay;
                }
                else
                {
                    throw new ArgumentException($"Invalid day key in OperationalWindow: '{dayKey}'");
                }
            }
        }

        return day;
    }

    /// <summary>
    /// Convert a domain OperationalWindow back into the data-model representation (Dictionary&lt;string,string&gt;).
    /// Each day's value is a semicolon-separated list of intervals in the form "HH:mm-HH:mm". Days with no intervals will have value "n/a".
    /// </summary>
    private Dictionary<string, string> BuildOperationalWindowModel(OperationalWindow? opWindow)
    {
        var res = new Dictionary<string, string>();
        if (opWindow == null) return res;

        foreach (var kv in opWindow.Schedule)
        {
            var dayName = kv.Key.ToString();
            var intervals = kv.Value;
            if (intervals.Count == 0)
            {
                res[dayName] = "n/a";
            }
            else
            {
                var tokens = intervals.Select(iv => $"{iv.Start:hh\\:mm}-{iv.End:hh\\:mm}");
                res[dayName] = string.Join(";", tokens);
            }
        }

        return res;
    }
}