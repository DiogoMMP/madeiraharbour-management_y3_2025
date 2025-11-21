using DataModel.DTO;
using DataModel.Mapper;
using Domain.Model.Qualification.Entities;
using Domain.Model.Staff.Entities;
using Domain.Model.Staff.ValueObjects;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;
using DataModel.Model;

namespace DataModel.Repository;

/// <summary>
/// Repository class for managing Staff entities
/// </summary>
public class StaffRepository : GenericRepository<Staff>, IStaffRepository
{
    /// <summary>
    /// Mapper for Staff entity
    /// </summary>
    private readonly StaffMapper _staffMapper;

    /// <summary>
    /// Constructor for StaffRepository
    /// </summary>
    /// <param name="context">
    /// Database context
    /// </param>
    /// <param name="staffMapper">
    /// Mapper for Staff entity
    /// </param>
    public StaffRepository(DbContext context, StaffMapper staffMapper) : base(context)
    {
        _staffMapper = staffMapper;
    }

    /// <summary>
    /// Gets all staff members asynchronously.
    /// </summary>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains an enumerable of <see cref="Staff"/> entities.
    /// </returns>
    public async Task<IEnumerable<Staff>> GetStaffsAsync()
    {
        IEnumerable<StaffModel> staffModels = await _context.Set<StaffModel>()
            .Include(x => x.Qualifications)
            .ToListAsync();


        return _staffMapper.ToDomain(staffModels);
    }

    /// <summary>
    /// Gets qualifications for a staff member by their staff ID asynchronously.
    /// </summary>
    /// <param name="staffId">
    /// The ID of the staff member.
    /// </param>
    /// <returns>
    /// A task that returns the asynchronous operation. The task result contains an enumerable of <see cref="Qualification"/> entities.
    /// From a staff.
    /// </returns>
    public async Task<IEnumerable<Qualification>> GetQualificationsByStaffIdAsync(string staffId)
    {
        StaffModel? staffModel = await _context.Set<StaffModel>()
            .Include(x => x.Qualifications)
            .FirstOrDefaultAsync(s => s.StaffId == staffId);

        if (staffModel == null) return Enumerable.Empty<Qualification>();

        var staff = _staffMapper.ToDomain(staffModel);
        if (staff == null) return Enumerable.Empty<Qualification>();

        return staff.GetQualificationsList();
    }

    /// <summary>
    /// Gets a staff member by their staff ID asynchronously.   
    /// </summary>
    /// <param name="staffId">
    /// The ID of the staff member.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the <see cref="Staff"/> entity if found; otherwise, null.
    /// </returns>
    public async Task<Staff?> GetStaffByStaffIdAsync(string staffId)
    {
        StaffModel? staffModel = await _context.Set<StaffModel>()
            .Include(s => s.Qualifications)
            .FirstOrDefaultAsync(s => s.StaffId == staffId);

        if (staffModel == null) return null;

        return _staffMapper.ToDomain(staffModel);
    }

    /// <summary>
    /// Gets staff members by their name asynchronously.
    /// </summary>
    /// <param name="name">
    /// The name of the staff members.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains an enumerable of <see cref="Staff"/> entities.
    /// </returns>
    public async Task<IEnumerable<Staff>> GetStaffByNameAsync(string name)
    {
        var staffModels = await _context.Set<StaffModel>()
            .Include(s => s.Qualifications)
            .Where(s => s.Name == name)
            .ToListAsync();

        return _staffMapper.ToDomain(staffModels);
    }

    /// <summary>
    /// Gets staff members by their status asynchronously.
    /// </summary>
    /// <param name="status">
    /// The status of the staff members.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains an enumerable of <see cref="Staff"/> entities.
    /// </returns>
    public async Task<IEnumerable<Staff>> GetStaffByStatusAsync(StaffMemberStatus status)
    {
        var statusStr = status.ToString();
        var staffModels = await _context.Set<StaffModel>()
            .Include(s => s.Qualifications)
            .Where(s => s.Status == statusStr)
            .ToListAsync();

        return _staffMapper.ToDomain(staffModels);
    }

    /// <summary>
    /// Resolves qualifications by checking local cache and database, creating new records as needed.
    /// </summary>
    /// <param name="staffModelQualifications">
    /// The list of qualifications to resolve.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains a list of resolved <see cref="QualificationDataModel"/> entities.
    /// </returns>
    private async Task<List<QualificationDataModel>> ResolveQualificationsAsync(List<QualificationDataModel> staffModelQualifications)
    {
        var incomingQualificationIds = staffModelQualifications
            .Select(q => q.QualificationId)
            .Where(n => !string.IsNullOrEmpty(n))
            .ToList();

        var pairs = incomingQualificationIds
            .Select(n => new { Original = n, Lower = n.ToLowerInvariant() })
            .GroupBy(x => x.Lower)
            .Select(g => g.First())
            .ToList();

        var lowers = pairs.Select(p => p.Lower).ToList();

        // Load existing tracked models from DB matching normalized ids
        var trackedFromDb = new List<QualificationDataModel>();
        if (lowers.Any())
        {
            trackedFromDb = await _context.Set<QualificationDataModel>()
                .Where(q => lowers.Contains(q.QualificationId.ToLower()))
                .ToListAsync();
        }

        var existingLower = trackedFromDb
            .Select(q => q.QualificationId.Trim().ToLowerInvariant())
            .ToHashSet();

        // Create any missing QualificationDataModel instances and attach them to context
        foreach (var p in pairs.Where(p => !existingLower.Contains(p.Lower)))
        {
            var newModel = new QualificationDataModel { QualificationId = p.Original };
            _context.Set<QualificationDataModel>().Add(newModel);
            trackedFromDb.Add(newModel);
            existingLower.Add(p.Lower);
        }

        // Deduplicate by normalized id to be safe
        var result = trackedFromDb
            .GroupBy(q => q.QualificationId.Trim().ToLowerInvariant())
            .Select(g => g.First())
            .ToList();

        return result;
            
            
    }

    /// <summary>
    /// Adds a new staff member asynchronously.
    /// </summary>
    /// <param name="staff">
    /// The staff member to be added.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the added <see cref="Staff"/> entity, or null if the operation failed.
    /// </returns>
    public new async Task<Staff?> Add(Staff staff)
    {
        StaffModel staffModel = _staffMapper.ToModel(staff);
        
        var trackedQualifications = await ResolveQualificationsAsync(staffModel.Qualifications);

        staffModel.Qualifications = trackedQualifications;
        
        var entry = _context.Set<StaffModel>().Add(staffModel);

        await _context.SaveChangesAsync();

        StaffModel staffModelSaved = entry.Entity;

        Staff? staffSaved = _staffMapper.ToDomain(staffModelSaved);

        return staffSaved;
    }


    /// <summary>
    /// Updates an existing staff member asynchronously.
    /// </summary>
    /// <param name="currentStaffId">
    /// The current ID of the staff member to be updated.
    /// </param>
    /// <param name="staff">
    /// The updated staff member data.
    /// </param>
    /// <param name="errorMessages">
    /// A list to collect error messages during the update process.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the updated <see cref="Staff"/> entity if the update was successful; otherwise, null.
    /// </returns>
    public async Task<Staff?> Update(string currentStaffId, Staff staff, List<string> errorMessages)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(currentStaffId))
            {
                errorMessages.Add("Invalid currentStaffId");
                return null;
            }

            StaffModel? staffModel = await _context.Set<StaffModel>()
                .Include(s => s.Qualifications)
                .FirstOrDefaultAsync(s => s.StaffId == currentStaffId);

            if (staffModel == null)
            {
                errorMessages.Add("Not found");
                return null;
            }

            _staffMapper.UpdateModel(staffModel, staff);

            var trackedQualifications = await ResolveQualificationsAsync(staffModel.Qualifications);
            staffModel.Qualifications.Clear();
           
            foreach (var q in trackedQualifications)
                staffModel.Qualifications.Add(q);
            
            _context.Entry(staffModel).State = EntityState.Modified;

            await _context.SaveChangesAsync();

            return _staffMapper.ToDomain(staffModel);
        }
        catch (DbUpdateConcurrencyException)
        {
            if (!await StaffExistsId(currentStaffId))
            {
                errorMessages.Add("Staff not found");
                return null;
            }
        }

        return null;
    }

    /// <summary>
    /// Deactivates a staff member asynchronously.
    /// </summary>
    /// <param name="staff">
    /// The staff member
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the deactivated <see cref="Staff"/> entity if successful; otherwise, null.
    /// </returns>
    public async Task<Staff?> Deactivate(Staff staff)
    {
        var staffId = staff.GetStaffMemberId().Value;

        StaffModel? staffModel = await _context.Set<StaffModel>()
            .FirstOrDefaultAsync(s => s.StaffId == staffId);

        if (staffModel == null) return null;

        staffModel.Status = StaffMemberStatus.Unavailable.ToString();

        _context.Entry(staffModel).State = EntityState.Modified;

        await _context.SaveChangesAsync();

        return _staffMapper.ToDomain(staffModel);
    }

    /// <summary>
    /// Activates a staff member asynchronously.
    /// </summary>
    /// <param name="staff">
    /// The staff member
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains the activated <see cref="Staff"/> entity if successful; otherwise, null.
    /// </returns>
    public async Task<Staff?> Activate(Staff staff)
    {
        var staffId = staff.GetStaffMemberId().Value;

        StaffModel? staffModel = await _context.Set<StaffModel>()
            .FirstOrDefaultAsync(s => s.StaffId == staffId);

        if (staffModel == null) return null;

        staffModel.Status = StaffMemberStatus.Available.ToString();
        _context.Entry(staffModel).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        return _staffMapper.ToDomain(staffModel);
    }

    /// <summary>
    /// Checks if a staff member exists by their ID asynchronously.
    /// </summary>
    /// <param name="id">
    /// The ID of the staff member.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains true if the staff member id exists; otherwise, false.
    /// </returns>
    public async Task<bool> StaffExistsId(string id)
    {
        return await _context.Set<StaffModel>().AnyAsync(e => e.StaffId == id);
    }

    /// <summary>
    /// Checks if a staff member exists by their email asynchronously.
    /// </summary>
    /// <param name="email">
    /// The email of the staff member.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains true if the staff member email exists; otherwise, false.
    /// </returns>
    public async Task<bool> StaffExistsEmail(string email)
    {
        return await _context.Set<StaffModel>().AnyAsync(e => e.Email == email);
    }

    /// <summary>
    /// Checks if a staff member exists by their phone number asynchronously.
    /// </summary>
    /// <param name="phoneNumber">
    /// The phone number of the staff member.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains true if the staff member phone number exists; otherwise, false.
    /// </returns>
    public async Task<bool> StaffExistsPhoneNumber(string phoneNumber)
    {
        return await _context.Set<StaffModel>().AnyAsync(e => e.PhoneNumber == phoneNumber);
    }

    /// <summary>
    /// Gets staff members assigned to a specific physical resource ID asynchronously.
    /// </summary>
    /// <param name="physicalResourceId">
    /// The physical resource ID.
    /// </param>
    /// <returns>
    /// A task that represents the asynchronous operation. The task result contains an enumerable of <see cref="Staff"/> entities assigned to the specified physical resource ID.
    /// </returns>
    public async Task<IEnumerable<Staff>> GetStaffByAssignedPhysicalResourceIdAsync(string physicalResourceId)
    {
        if (string.IsNullOrWhiteSpace(physicalResourceId)) return Enumerable.Empty<Staff>();

        var staffModels = await _context.Set<StaffModel>()
            .Include(s => s.Qualifications)
            .Where(s => s.AssignedPhysicalResourceId == physicalResourceId)
            .ToListAsync();

        var domains = _staffMapper.ToDomain(staffModels);
        return domains;
    }
}