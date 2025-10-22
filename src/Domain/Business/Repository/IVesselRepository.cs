using Domain.Model.Vessel.Entities;

namespace Domain.Repository;


public interface IVesselRepository : IGenericRepository<Vessel>
{

    Task<IEnumerable<Vessel>> GetAllVtList();
    Task<Vessel?> QueriesVesselByImo(string imo);
    Task<Vessel?> QueriesVesselByName(string vesselName);

    Task<Vessel?> QueriesVesselByOp(string vesselOperator);
    Task<Vessel?> AddVessel(Vessel vessel);
    Task<Vessel?> UpdateVessel(Vessel vessel, List<string> errorMessages);
}