using Domain.Model.Vessel.Entities;

namespace Domain.Repository;


public interface IVesselRepository : IGenericRepository<Vessel>
{

    Task<IEnumerable<Vessel>> GetAllVtList();
    Task<Vessel?> QueriesVesselByImo(string imo);

    Task<bool?> CreateUpdVessel(Vessel vessel, Vessel? existingVessel);

    Task<Vessel?> CheckVesselExist(Vessel vessel);

}