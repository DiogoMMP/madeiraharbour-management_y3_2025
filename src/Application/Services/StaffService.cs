using DataModel.DTO;
using DataModel.Mapper;
using Domain.Model.Staff.Entities;
using Domain.Repository;
using Domain.Model.Staff.ValueObjects;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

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
    /// Constructor to initialize the service with a staff repository
    /// </summary>
    /// <param name="staffRepository">
    /// Repository for accessing staff data
    /// </param>
    /// <param name="staffMapper">
    /// Mapper for converting between Staff domain and DTOs
    /// </param>
    public StaffService (IStaffRepository staffRepository, StaffMapper staffMapper)
    {
        _staffRepository = staffRepository;
        _staffMapper = staffMapper;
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

        // mapper provides collection overload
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
        var qualSet = new HashSet<string>(qualificationNames, StringComparer.OrdinalIgnoreCase);
         if (qualSet.Count == 0) return Enumerable.Empty<StaffDto>();

        var filtered = (await _staffRepository.GetStaffsAsync()).Where(s => s.GetQualificationsList().Any(q => qualSet.Contains(q.GetQualificationName())));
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

        var staffDomain = _staffMapper.ToDomain(staffDto);
 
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

        if (!string.IsNullOrWhiteSpace(staffDto.PhoneNumber) && await _staffRepository.StaffExistsPhoneNumber(staffDto.PhoneNumber))
        {
            errors.Add("Staff with the provided phone number already exists");
            return (null, errors);
        }

        var created = await _staffRepository.Add(staffDomain);
        if (created == null)
        {
            errors.Add("Failed to create staff");
            return (null, errors);
        }

        return (_staffMapper.ToDto(created), errors);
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

        await CheckId(currentStaffId, staffDto, errors);

        await CheckEmail(currentStaffId, staffDto, currentStaff, errors);

        await CheckPhoneNumber(currentStaffId, staffDto, currentStaff, errors);

        var staffDomain = _staffMapper.ToDomain(staffDto);
        if (staffDomain == null)
        {
            errors.Add("Invalid data in StaffDto - mapping failed");
            return (null, errors);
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
    private async Task CheckPhoneNumber(string currentStaffId, StaffDto staffDto, Staff currentStaff, List<string> errors)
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
                    return;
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
                    return;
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
                return;
            }
        }
    }
}