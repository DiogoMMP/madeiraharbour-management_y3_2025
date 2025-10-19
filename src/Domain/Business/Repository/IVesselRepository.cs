using Domain.Model.Vessel.Entities;

namespace Domain.Repository;


public interface IVesselRepository : IGenericRepository<Vessel>
{
    
    new Task<Vessel?> queriesVesselByIMO(string imo);

    new Task<bool?> createUpdVessel(Vessel vessel, Vessel existingVessel);

    Task<Vessel?> checkVesselExist(Vessel vessel);

}