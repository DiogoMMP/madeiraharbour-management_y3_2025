using Domain.Model.Qualification.Entities;

namespace Domain.Repository;


public interface IQualificationRepository : IGenericRepository<Qualification>
{
    Task<IEnumerable<Qualification>> GetQualificationsAsync();

    Task<Qualification> GetQualificationByIdAsync(long id);

    Task<Qualification> GetQualificationByNameAsync(string name);
    
    Task<Qualification> GetQualificationByQualificationIdAsync(string qualificationId);

    Task<Qualification> Add(Qualification qualification);

    Task<Qualification> Update(Qualification qualification, List<string> errorMessages);

    Task<bool> QualificationExistsName(string name);
    
    Task<bool> QualificationExistsId(string id);
}