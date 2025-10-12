using DataModel.Model;

namespace DataModel.Repository;

using Microsoft.EntityFrameworkCore;


public interface IDatabaseContext
{
	DbSet<QualificationDataModel> Qualifications { get; set; }
}