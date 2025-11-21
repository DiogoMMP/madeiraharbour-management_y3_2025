using DataModel.DTO;
using DataModel.Mapper;
using Domain.Model.Qualification.Entities;
using Domain.Model.Staff.Entities;
using Domain.Repository;
using Domain.Model.Staff.ValueObjects;
using Domain.Model.PhysicalResource.Entities;

namespace Application.Services;

/// <summary>
/// Service class for managing staff
/// </summary>
public class StaffService
{
    /// <summary>
    /// Repository for accessing staff data
    /// </summary>
    private readonly IStaffRepository _staffRepository;

    /// <summary>
    /// Mapper for converting between Staff domain and DTOs
    /// </summary>
    private readonly StaffMapper _staffMapper;

    /// <summary>
    /// Repository for accessing qualification data
    /// </summary>
    private readonly IQualificationRepository _qualificationRepository;

    /// <summary>
    /// Repository for accessing physical resource data
    /// </summary>
    private readonly IPhysicalResourceRepository _physicalResourceRepository;

    /// <summary>
    /// Constructor to initialize the service with a staff repository
    /// </summary>
    /// <param name="staffRepository">
    /// Repository for accessing staff data
    /// </param>
    /// <param name="staffMapper">
    /// Mapper for converting between Staff domain and DTOs
    /// </param>
    /// <param name="qualificationRepository">
    /// Repository for accessing qualification data
    /// </param>
    /// <param name="physicalResourceRepository">
    /// Repository for accessing physical resource data
    /// </param>
    public StaffService(IStaffRepository staffRepository, StaffMapper staffMapper,
        IQualificationRepository qualificationRepository, IPhysicalResourceRepository physicalResourceRepository)
    {
        _staffRepository = staffRepository;
        _staffMapper = staffMapper;
        _qualificationRepository = qualificationRepository;
        _physicalResourceRepository = physicalResourceRepository;
    }

    /// <summary>
    /// Retrieve all staff members
    /// </summary>
    /// <returns>
    /// A collection of StaffDto representing all staff members
    /// </returns>
    public async Task<IEnumerable<StaffDto>> GetAll()
    {
        var staffMembers = await _staffRepository.GetStaffsAsync();

        return _staffMapper.ToDto(staffMembers);
    }

    /// <summary>
    /// Retrieve a staff member by their staff id
    /// </summary>
    /// <param name="staffId">
    /// The staff id of the staff member to retrieve
    /// </param>
    /// <returns>
    /// The StaffDto representing the staff member, or null if not found
    /// </returns>
    public async Task<StaffDto?> GetByStaffIdAsync(string staffId)
    {
        var staff = await _staffRepository.GetStaffByStaffIdAsync(staffId);
        if (staff == null) return null;
        return _staffMapper.ToDto(staff);
    }

    /// <summary>
    /// Get staff by name (matches any staff with the provided name as a substring, case insensitive)
    /// </summary>
    /// <param name="name">
    /// The name or substring to search for
    /// </param>
    /// <returns>
    /// A collection of StaffDto representing matching staff members
    /// </returns>
    public async Task<IEnumerable<StaffDto>> GetByNameAsync(string name)
    {
        var staffs = await _staffRepository.GetStaffByNameAsync(name);
        return _staffMapper.ToDto(staffs);
    }

    /// <summary>
    /// Get staff by status
    /// </summary>
    /// <param name="status">
    /// The status to filter by
    /// </param>
    /// <returns>
    /// A collection of StaffDto representing matching staff members
    /// </returns>
    public async Task<IEnumerable<StaffDto>> GetByStatusAsync(StaffMemberStatus status)
    {
        var staffs = await _staffRepository.GetStaffByStatusAsync(status);
        return _staffMapper.ToDto(staffs);
    }

    /// <summary>
    /// Get staff by qualification names
    /// </summary>
    /// <param name="qualificationNames">
    /// The qualification names to filter by
    /// </param>
    /// <returns>
    /// A collection of StaffDto representing matching staff members
    /// </returns>
    public async Task<IEnumerable<StaffDto>> GetByQualificationAsync(IEnumerable<string> qualificationNames)
    {
        var allQualifications = (await _qualificationRepository.GetQualificationsAsync()).ToList();
        var qualSet = new HashSet<string>(qualificationNames, StringComparer.OrdinalIgnoreCase);
        if (qualSet.Count == 0) return Enumerable.Empty<StaffDto>();

        var availableNames = new HashSet<string>(allQualifications.Select(q => q.GetQualificationName()),
            StringComparer.OrdinalIgnoreCase);
        var missing = qualSet.Where(q => !availableNames.Contains(q)).ToList();
        if (missing.Count > 0)
        {
            throw new ArgumentException(
                $"No qualifications found with the provided names. Missing: {string.Join(", ", missing)}");
        }

        var filtered = (await _staffRepository.GetStaffsAsync()).Where(s =>
            s.GetQualificationsList().Any(q => qualSet.Contains(q.GetQualificationName())));
        return _staffMapper.ToDto(filtered);
    }

    /// <summary>
    /// Get qualification names by staff id
    /// </summary>
    /// <param name="staffId">
    /// The staff id to retrieve qualifications for
    /// </param>
    /// <returns>
    /// A collection of qualification names associated with the staff member
    /// </returns>
    public async Task<IEnumerable<string>> GetQualificationsByStaffIdAsync(string staffId)
    {
        var quals = await _staffRepository.GetQualificationsByStaffIdAsync(staffId);
        return quals.Select(q => q.GetQualificationName());
    }

    /// <summary>
    /// Deactivate staff
    /// </summary>
    /// <param name="staffDto">
    /// The StaffDto representing the staff member to deactivate
    /// </param>
    /// <returns>
    /// The updated StaffDto if successful; otherwise, null
    /// </returns>
    public async Task<StaffDto?> DeactivateAsync(StaffDto staffDto)
    {
        var domain = _staffMapper.ToDomain(staffDto);
        var result = await _staffRepository.Deactivate(domain);
        if (result == null) return null;
        return _staffMapper.ToDto(result);
    }

    /// <summary>
    /// Activate staff
    /// </summary>
    /// <param name="staffDto">
    /// The StaffDto representing the staff member to activate
    /// </param>
    /// <returns>
    /// The updated StaffDto if successful; otherwise, null
    /// </returns>
    public async Task<StaffDto?> ActivateAsync(StaffDto staffDto)
    {
        var domain = _staffMapper.ToDomain(staffDto);
        var result = await _staffRepository.Activate(domain);
        if (result == null) return null;
        return _staffMapper.ToDto(result);
    }

    /// <summary>
    /// Create a new staff member
    /// </summary>
    /// <param name="staffDto">
    /// The StaffDto representing the staff member to create
    /// </param>
    /// <returns>
    /// A tuple containing the created StaffDto and a list of error messages (if any)
    /// </returns>
    public async Task<(StaffDto? Staff, List<string> Errors)> CreateAsync(StaffDto staffDto)
    {
        var errors = new List<string>();

        if (!string.IsNullOrWhiteSpace(staffDto.AssignedPhysicalResource))
        {
            throw new ArgumentException("Assigning physical resources during staff creation is not supported.");
        }

        var matchedQualifications = await GetMatchedQualificationsAsync(staffDto.QualificationsList, errors);

        var staffDomain = _staffMapper.ToDomain(staffDto);

        if (matchedQualifications.Count > 0)
        {
            staffDomain.AssignQualifications(matchedQualifications);
        }

        if (await _staffRepository.StaffExistsId(staffDto.StaffMemberId))
        {
            errors.Add("Staff with the provided StaffMemberId already exists");
            return (null, errors);
        }

        if (!string.IsNullOrWhiteSpace(staffDto.Email) && await _staffRepository.StaffExistsEmail(staffDto.Email))
        {
            errors.Add("Staff with the provided email already exists");
            return (null, errors);
        }

        if (!string.IsNullOrWhiteSpace(staffDto.PhoneNumber) &&
            await _staffRepository.StaffExistsPhoneNumber(staffDto.PhoneNumber))
        {
            errors.Add("Staff with the provided phone number already exists");
            return (null, errors);
        }

        if (errors.Count > 0)
        {
            return (null, errors);
        }

        try
        {
            var created = await _staffRepository.Add(staffDomain);
            if (created == null)
            {
                errors.Add("Failed to create staff");
                return (null, errors);
            }

            return (_staffMapper.ToDto(created), errors);
        }
        catch (ArgumentException ae)
        {
            errors.Add(ae.Message);
            return (null, errors);
        }
        catch (Exception)
        {
            errors.Add("Failed to create staff");
            return (null, errors);
        }
    }

    /// <summary>
    /// Update an existing staff member
    /// </summary>
    /// <param name="currentStaffId">
    /// The current staff id of the staff member to update
    /// </param>
    /// <param name="staffDto">
    /// The StaffDto representing the updated staff member data
    /// </param>
    /// <returns>
    /// A tuple containing the updated StaffDto and a list of error messages (if any)
    /// </returns>
    public async Task<(StaffDto? Staff, List<string> Errors)> UpdateAsync(string currentStaffId, StaffDto staffDto)
    {
        var errors = new List<string>();

        if (string.IsNullOrWhiteSpace(currentStaffId))
        {
            errors.Add("Invalid currentStaffId");
            return (null, errors);
        }

        var currentStaff = await _staffRepository.GetStaffByStaffIdAsync(currentStaffId);
        if (currentStaff == null)
        {
            errors.Add("Current staff not found");
            return (null, errors);
        }

        var matchedQualifications = await GetMatchedQualificationsAsync(staffDto.QualificationsList, errors);

        var assignedPhysicalResource =
            await GetPhysicalResourceIfExistsAsync(staffDto.AssignedPhysicalResource, errors);

        await CheckId(currentStaffId, staffDto, errors);

        await CheckEmail(currentStaffId, staffDto, currentStaff, errors);

        await CheckPhoneNumber(currentStaffId, staffDto, currentStaff, errors);

        if (errors.Count > 0)
        {
            return (null, errors);
        }

        var staffDomain = _staffMapper.ToDomain(staffDto);

        if (matchedQualifications.Count > 0)
        {
            staffDomain.AssignQualifications(matchedQualifications);
        }

        if (assignedPhysicalResource != null)
        {
            staffDomain.AssignPhysicalResource(assignedPhysicalResource.PhysicalResourceId.Value);
        }
        else
        {
            staffDomain.UnassignPhysicalResource();
        }

        var updated = await _staffRepository.Update(currentStaffId, staffDomain, errors);
        if (updated == null) return (null, errors);

        return (_staffMapper.ToDto(updated), errors);
    }

    /// <summary>
    /// Checks if the Phone Number already exists in the system.
    /// </summary>
    /// <param name="currentStaffId">
    /// The current staff id of the staff member being updated
    /// </param>
    /// <param name="staffDto">
    /// The StaffDto containing the updated staff member data
    /// </param>
    /// <param name="currentStaff">
    /// The current Staff domain entity
    /// </param>
    /// <param name="errors">
    /// A list to collect error messages during the check process
    /// </param>
    private async Task CheckPhoneNumber(string currentStaffId, StaffDto staffDto, Staff currentStaff,
        List<string> errors)
    {
        if (!string.IsNullOrWhiteSpace(staffDto.PhoneNumber))
        {
            var newPhone = staffDto.PhoneNumber.Trim();
            var currentPhone = currentStaff.GetPhoneNumber().Value;
            if (!string.Equals(newPhone, currentPhone, StringComparison.OrdinalIgnoreCase))
            {
                bool phoneUsedByOther = (await _staffRepository.GetStaffsAsync())
                    .Any(s => string.Equals(s.GetPhoneNumber().Value, newPhone, StringComparison.OrdinalIgnoreCase)
                              && s.GetStaffMemberId().Value != currentStaffId);
                if (phoneUsedByOther)
                {
                    errors.Add("Another staff with the provided phone number already exists");
                }
            }
        }
    }

    /// <summary>
    /// Checks if the Email already exists in the system.
    /// </summary>
    /// <param name="currentStaffId">
    /// The current staff id of the staff member being updated
    /// </param>
    /// <param name="staffDto">
    /// The StaffDto containing the updated staff member data
    /// </param>
    /// <param name="currentStaff">
    /// The current Staff domain entity
    /// </param>
    /// <param name="errors">
    /// A list to collect error messages during the check process
    /// </param>
    private async Task CheckEmail(string currentStaffId, StaffDto staffDto, Staff currentStaff, List<string> errors)
    {
        if (!string.IsNullOrWhiteSpace(staffDto.Email))
        {
            var newEmail = staffDto.Email.Trim();
            var currentEmail = currentStaff.GetEmail().Value;
            if (!string.Equals(newEmail, currentEmail, StringComparison.OrdinalIgnoreCase))
            {
                bool emailUsedByOther = (await _staffRepository.GetStaffsAsync())
                    .Any(s => string.Equals(s.GetEmail().Value, newEmail, StringComparison.OrdinalIgnoreCase)
                              && s.GetStaffMemberId().Value != currentStaffId);
                if (emailUsedByOther)
                {
                    errors.Add("Another staff with the provided email already exists");
                }
            }
        }
    }

    /// <summary>
    /// Checks if the StaffMemberId already exists in the system.
    /// </summary>
    /// <param name="currentStaffId">
    /// The current staff id of the staff member being updated
    /// </param>
    /// <param name="staffDto">
    /// The StaffDto containing the updated staff member data
    /// </param>
    /// <param name="errors">
    /// A list to collect error messages during the check process
    /// </param>
    private async Task CheckId(string currentStaffId, StaffDto staffDto, List<string> errors)
    {
        if (!string.Equals(staffDto.StaffMemberId, currentStaffId, StringComparison.Ordinal))
        {
            if (await _staffRepository.StaffExistsId(staffDto.StaffMemberId))
            {
                errors.Add("Another staff with the provided StaffMemberId already exists");
            }
        }
    }

    private async Task<List<Qualification>> GetMatchedQualificationsAsync(IEnumerable<string>? qualificationNames,
        List<string> errors)
    {
        var result = new List<Qualification>();

        if (qualificationNames == null) return result;

        var normalized = qualificationNames
            .Where(q => !string.IsNullOrWhiteSpace(q))
            .Select(q => q.Trim())
            .ToList();

        if (normalized.Count == 0) return result;

        var allQualifications = (await _qualificationRepository.GetQualificationsAsync()).ToList();
        var availableNames = new HashSet<string>(allQualifications.Select(q => q.GetQualificationName()),
            StringComparer.OrdinalIgnoreCase);
        var missing = normalized.Where(q => !availableNames.Contains(q)).ToList();
        if (missing.Count > 0)
        {
            errors.Add($"No qualifications found with the provided names. Missing: {string.Join(", ", missing)}");
            return result;
        }

        result = allQualifications
            .Where(q => normalized.Any(n =>
                string.Equals(q.GetQualificationName(), n, StringComparison.OrdinalIgnoreCase)))
            .ToList();

        return result;
    }

    private async Task<PhysicalResource?> GetPhysicalResourceIfExistsAsync(string? physicalResourceId,
        List<string> errors)
    {
        if (string.IsNullOrWhiteSpace(physicalResourceId)) return null;

        var resource = await _physicalResourceRepository.GetPhysicalResourceByIdAsync(physicalResourceId);
        if (resource != null) return resource;

        errors.Add("No physical resource found with the provided id or code.");
        throw new Exception("No physical resource found with the provided id or code.");
    }

    /// <summary>
    /// Get staff assigned to a given physical resource (crane) by its business id/string.
    /// </summary>
    /// <param name="physicalResourceId">business id/code of the physical resource</param>
    /// <returns>Collection of StaffDto assigned to the crane</returns>
    public async Task<IEnumerable<StaffDto>> GetStaffByAssignedPhysicalResourceIdAsync(string? physicalResourceId)
    {
        if (string.IsNullOrWhiteSpace(physicalResourceId)) return Enumerable.Empty<StaffDto>();

        // The repository exposes a method that returns StaffDto directly for efficiency
        try
        {
            var staffs = await _staffRepository.GetStaffByAssignedPhysicalResourceIdAsync(physicalResourceId);
            return _staffMapper.ToDto(staffs);
        }
        catch
        {
            // On any error, return empty list to avoid bubbling internal exceptions to callers; callers can change behaviour if needed
            return Enumerable.Empty<StaffDto>();
        }
    }
}