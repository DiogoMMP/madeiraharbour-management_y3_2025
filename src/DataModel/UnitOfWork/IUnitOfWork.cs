
using Domain.Repository;

namespace DataModel.UnitOfWork;

public interface IUnitOfWork : IDisposable
{
    IGenericRepository Generic { get; }

    IQualificationRepository Qualification { get; }
    
    IVesselRepository Vessel { get; }

    Task<int> CompleteAsync();
}
