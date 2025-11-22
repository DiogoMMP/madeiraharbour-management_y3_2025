using Domain.Model.Qualification.Entities;
using Domain.Model.Staff.Entities;
using Domain.Model.Staff.ValueObjects;

namespace Domain.Repository;

public interface IStaffRepository : IGenericRepository<Staff>
{
    Task<IEnumerable<Staff>> GetStaffsAsync();
    
    Task<IEnumerable<Qualification>> GetQualificationsByStaffIdAsync(string staffId);
    
    Task<Staff?> GetStaffByStaffIdAsync(string staffId);
    
    Task<IEnumerable<Staff>> GetStaffByNameAsync(string name);
    
    Task<IEnumerable<Staff>> GetStaffByStatusAsync(StaffMemberStatus status);
    
    Task<IEnumerable<Staff>> GetStaffByAssignedPhysicalResourceIdAsync(string physicalResourceId);
    
    new Task<Staff?> Add(Staff staff);
    
    Task<Staff?> Update(string currentStaffId, Staff staff, List<string> errorMessages);
    
    Task<Staff?> Deactivate(Staff staff);
    
    Task<Staff?> Activate(Staff staff);
    
    Task<bool> StaffExistsId(string id);
    
    Task<bool> StaffExistsEmail(string email);
    
    Task<bool> StaffExistsPhoneNumber(string phoneNumber);
    
}