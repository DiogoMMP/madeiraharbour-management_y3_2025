
using Domain.Repository;

namespace DataModel.UnitOfWork;

public interface IUnitOfWork : IDisposable
{
    IGenericRepository Generic { get; }

    IQualificationRepository Qualification { get; }

    Task<int> CompleteAsync();
}