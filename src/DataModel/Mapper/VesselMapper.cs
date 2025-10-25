using DataModel.Model;
using Domain.Factories;
using Domain.Model.Vessel.Entities;
using DataModel.DTO;
using Domain.Model.Dock.Entities;
using Domain.Model.Shared;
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

    /// <summary>
    /// Constructor to initialize the mapper with a vessel factory.
    /// </summary>
    /// <param name="vesselFactory">Factory for creating Vessel domain entities.</param>
    /// <param name="vesselTypeMapper"></param>
    /// <param name="dockMapper"></param>
    public VesselMapper(IVesselFactory vesselFactory, VesselTypeMapper vesselTypeMapper, DockMapper dockMapper)
    {
        _vesselFactory = vesselFactory;
        _vesselTypeMapper = vesselTypeMapper;
        _dockMapper = dockMapper;
    }

    /// <summary>
    /// Converts a VesselModel data model to a Vessel domain entity.
    /// </summary>
    /// <param name="vesselModel">The data model to convert.</param>
    /// <returns>A Vessel domain entity or null if conversion fails.</returns>
    public Vessel? ToDomain(VesselModel? vesselModel)
    {
        try
        {
            if (vesselModel != null)
            {
                var vesselType =  _vesselTypeMapper.ToDomain(vesselModel.VesselType);
                var dockModel = _dockMapper.ToDomain(vesselModel.Dock);
                if (vesselType != null && dockModel != null)
                {
                    Vessel vesselDomain = _vesselFactory.NewVessel(vesselModel.IMO, vesselModel.VesselName, vesselModel.Size, vesselType , dockModel);
                    vesselDomain.Id = vesselModel.Id;
                    return vesselDomain;
                }
            }

            return null;
        }
        catch (ArgumentException ex)
        {
            if (vesselModel != null)
                Console.WriteLine(
                    $"VesselMapper.ToDomain: invalid data for VesselModel (Id={vesselModel.Id}): {ex.Message}");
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
        var vessels = new List<Vessel>();

        foreach (var vesselModel in vesselModels)
        {
            Vessel? vessel = ToDomain(vesselModel);
            if (vessel != null) vessels.Add(vessel);
        }

        return vessels;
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
        return new VesselModel(vessel, vesselTypeModel, dockModel);
    }

    /// <summary>
    /// Converts a Vessel domain entity to a VesselDto.
    /// </summary>
    /// <param name="vessel">The Vessel domain entity.</param>
    /// <returns>A VesselDto representing the vessel.</returns>
    public VesselDto ToDto(Vessel? vessel)
    {
        if (vessel == null) throw new ArgumentNullException(nameof(vessel));
        return new VesselDto(vessel.GetVesselImo().Value, vessel.GetVesselName().Value, vessel.GetVesselSize().teuValue, vessel.GetVesselType().VesselTypeName.Value, vessel.GetVesselDock().DockId.Value);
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

        return vessels.Select(v => ToDto(v)).ToList();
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
    public Vessel dtoToDomain(VesselDto vesselDto, VesselType? vesselType, Dock? dock)
    {
        if (vesselType == null || dock == null)
        {
            throw new ArgumentNullException("VesselType or Dock cannot be null when converting DTO to Domain.");
        }
        return _vesselFactory.NewVessel(vesselDto.IMO, vesselDto.VesselName, vesselDto.Size, vesselType, dock);
    }
}
