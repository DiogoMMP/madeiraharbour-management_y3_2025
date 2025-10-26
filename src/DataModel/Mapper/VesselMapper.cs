using DataModel.Model;
using Domain.Factories;
using Domain.Model.Vessel.Entities;
using DataModel.DTO;
using Domain.Model.Dock.Entities;
using Domain.Model.Shared;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.VesselType.Entities;

namespace DataModel.Mapper;

/// <summary>
/// Mapper class responsible for converting between Vessel domain entities, DTOs, and data models.
/// </summary>
public class VesselMapper
{
    private readonly IVesselFactory _vesselFactory;
    
    /// <summary>
    /// Mapper for converting between VesselType domain entities and VesselType data models.
    /// </summary>
    private readonly VesselTypeMapper _vesselTypeMapper;
    
    /// <summary>
    /// Mapper for converting between Dock domain entities and Dock data models.
    /// </summary>
    private readonly DockMapper _dockMapper;
    
    private readonly ShippingAgentMapper _shippingAgentMapper;

    /// <summary>
    /// Constructor to initialize the mapper with a vessel factory.
    /// </summary>
    /// <param name="vesselFactory">Factory for creating Vessel domain entities.</param>
    /// <param name="vesselTypeMapper"></param>
    /// <param name="dockMapper"></param>
    /// <param name="shippingAgentMapper"></param>
    public VesselMapper(IVesselFactory vesselFactory, VesselTypeMapper vesselTypeMapper, DockMapper dockMapper, ShippingAgentMapper shippingAgentMapper)
    {
        _vesselFactory = vesselFactory;
        _vesselTypeMapper = vesselTypeMapper;
        _dockMapper = dockMapper;
        _shippingAgentMapper = shippingAgentMapper; 
    }

    /// <summary>
    /// Converts a VesselModel data model to a Vessel domain entity.
    /// </summary>
    /// <param name="vesselModel">The data model to convert.</param>
    /// <returns>A Vessel domain entity or null if conversion fails.</returns>
    public Vessel? ToDomain(VesselModel? vesselModel)
    {
        // prepare safe id/info for logging in case vesselModel is null or mapping fails
        string idInfo;
        if (vesselModel != null)
            idInfo = $"Id={vesselModel.Id} IMO={vesselModel.IMO}";
        else
            idInfo = "vesselModel=null";

        try
        {
            if (vesselModel == null)
            {
                Console.WriteLine("VesselMapper.ToDomain: vesselModel is null");
                return null;
            }

            if (vesselModel.VesselType == null)
            {
                Console.WriteLine($"VesselMapper.ToDomain: VesselType is null for {idInfo}");
                return null;
            }

            if (vesselModel.Dock == null)
            {
                Console.WriteLine($"VesselMapper.ToDomain: Dock is null for {idInfo}");
                return null;
            }

            // Use null-forgiving because we've checked vesselModel.VesselType and vesselModel.Dock above
            VesselType? vesselType = _vesselTypeMapper.ToDomain(vesselModel.VesselType);
            Dock dock = _dockMapper.ToDomain(vesselModel.Dock);
            ShippingAgent shippingAgent = _shippingAgentMapper.ToDomain(vesselModel.ShippingAgent);
            Vessel vesselDomain = _vesselFactory.NewVessel(vesselModel.IMO, vesselModel.VesselName, vesselModel.Size, vesselType ?? throw new InvalidOperationException(), dock, shippingAgent);
            vesselDomain.Id = vesselModel.Id;
            return vesselDomain;
        }
        catch (ArgumentException ex)
        {
            Console.WriteLine($"VesselMapper.ToDomain: invalid data for VesselModel ({idInfo}): {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Converts a collection of VesselModel data models to a list of Vessel domain entities.
    /// </summary>
    /// <param name="vesselModels">Collection of VesselModel objects.</param>
    /// <returns>List of Vessel domain entities.</returns>
    public List<Vessel> ToDomainList(IEnumerable<VesselModel?> vesselModels)
    {
        if (vesselModels == null)
            throw new ArgumentNullException(nameof(vesselModels));

        return vesselModels
            .Where(v => v != null)
            .Select(v => ToDomain(v))
            .Where(v => v is not null)
            .Select(v => v!)
            .ToList();
    }

    /// <summary>
    /// Converts a Vessel domain entity to a VesselModel data model.
    /// </summary>
    /// <param name="vessel">The Vessel domain entity.</param>
    /// <returns>The corresponding VesselModel data model.</returns>
    public VesselModel ToDataModel(Vessel vessel)
    {
        VesselTypeModel vesselTypeModel = _vesselTypeMapper.ToDataModel(vessel.VesselType);
        DockDataModel dockModel = _dockMapper.ToDataModel(vessel.Dock);
        ShippingAgentModel shippingAgentModel = _shippingAgentMapper.ToDataModel(vessel.ShippingAgent);
        return new VesselModel(vessel, vesselTypeModel, dockModel, shippingAgentModel);
    }

    /// <summary>
    /// Converts a Vessel domain entity to a VesselDto.
    /// </summary>
    /// <param name="vessel">The Vessel domain entity.</param>
    /// <returns>A VesselDto representing the vessel.</returns>
    public VesselDto ToDto(Vessel? vessel)
    {
        if (vessel == null) throw new ArgumentNullException(nameof(vessel));
        return new VesselDto(vessel.GetVesselImo().Value, vessel.GetVesselName().Value, vessel.GetVesselSize().teuValue, vessel.GetVesselType().VesselTypeName.Value, vessel.GetVesselDock().DockId.Value, vessel.ShippingAgent.ShippingAgentId.Value ?? throw new InvalidOperationException());
    }

    /// <summary>
    /// Converts a collection of Vessel domain entities to a list of VesselDto.
    /// </summary>
    /// <param name="vessels">Collection of Vessel domain entities.</param>
    /// <returns>List of VesselDto objects.</returns>
    public List<VesselDto> ToDtoList(IEnumerable<Vessel?> vessels)
    {
        if (vessels == null) 
            throw new ArgumentNullException(nameof(vessels));

        return vessels
            .Where(v => v != null)
            .Select(v => ToDto(v!))
            .ToList();
    }

    /// <summary>
    /// Updates the values of a VesselModel data model from another VesselModel.
    /// </summary>
    /// <param name="vesselModel">The data model to update.</param>
    /// <param name="vesselDomain">The data model with new values.</param>
    /// <returns>True if update is successful.</returns>
    public bool UpdateDataModel(VesselModel vesselModel, VesselModel vesselDomain)
    {
        vesselModel.VesselName = vesselDomain.VesselName;
        vesselModel.IMO = vesselDomain.IMO;
        vesselModel.Size = vesselDomain.Size;
        vesselModel.VesselType = vesselDomain.VesselType;
        vesselModel.Dock = vesselDomain.Dock;
        return true;
    }

    /// <summary>
    /// Updates a Vessel domain entity from a VesselDto.
    /// </summary>
    /// <param name="vessel">The Vessel to update.</param>
    /// <param name="vesselDto">The DTO containing new values.</param>
    /// <returns>The updated Vessel domain entity.</returns>
    public Vessel UpdateToDomain(Vessel vessel, VesselDto vesselDto)
    {
        if (vessel == null) throw new ArgumentNullException(nameof(vessel));
        if (vesselDto == null) throw new ArgumentNullException(nameof(vesselDto));

        vessel.UpdateVesselImo(new IMO(vesselDto.IMO));
        vessel.UpdateVesselName(new VesselName(vesselDto.VesselName));
        vessel.UpdateVesselSize(new Size(vesselDto.Size));
        vessel.UpdateVesselType(vessel.VesselType);
        vessel.UpdateVesselDock(vessel.Dock);

        return vessel;
    }

    /// <summary>
    /// Converts a VesselDto to a Vessel domain entity using provided VesselType and Dock.
    /// </summary>
    /// <param name="vesselDto">The DTO to convert.</param>
    /// <param name="vesselType">The VesselType to assign.</param>
    /// <param name="dock">The Dock to assign.</param>
    /// <returns>A new Vessel domain entity.</returns>
    public Vessel DtoToDomain(VesselDto vesselDto, VesselType? vesselType, Dock? dock, ShippingAgent? shippingAgent)
    {
        if (vesselType == null) throw new ArgumentNullException(nameof(vesselType));
        if (dock == null) throw new ArgumentNullException(nameof(dock));
        if (shippingAgent == null) throw new ArgumentNullException(nameof(shippingAgent));
        return _vesselFactory.NewVessel(vesselDto.IMO, vesselDto.VesselName, vesselDto.Size, vesselType, dock, shippingAgent);
    }
}
