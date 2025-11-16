using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.VesselType.Entities;

namespace DataModel.Mapper;

/// <summary>
/// Mapper class for converting between Dock domain entities and Dock data models.
/// </summary>
public class DockMapper
{
    /// <summary>
    /// Factory for creating Dock domain entities.
    /// </summary>
    private readonly IDockFactory _dockFactory;

    /// <summary>
    /// Mapper for converting between VesselType domain entities and VesselType data models.
    /// </summary>
    private readonly VesselTypeMapper _vesselTypeMapper;
    
    /// <summary>
    /// Constructor for DockMapper.
    /// </summary>
    /// <param name="dockFactory"> Factory for creating Dock domain entities. </param>
    public DockMapper(IDockFactory dockFactory)
    {
        _dockFactory = dockFactory;
        _vesselTypeMapper = new VesselTypeMapper(new VesselTypeFactory());
    }
    
    /// <summary>
    /// Converts a DockDataModel to a Dock domain entity.
    /// </summary>
    /// <param name="dockDataModel"> The DockDataModel to convert. </param>
    /// <returns> The corresponding Dock domain entity. </returns>
    public Dock ToDomain(DockDataModel dockDataModel)
    {
        var dockId = DockId.Create(dockDataModel.DockId);
        var dockName = DockName.Create(dockDataModel.DockName);
        var location = Location.Create(dockDataModel.Location);
        var length = Length.Create(dockDataModel.Length);
        var depth = Depth.Create(dockDataModel.Depth);
        var maxDraft = MaxDraft.Create(dockDataModel.MaxDraft);
        List<VesselType> vesselTypesDomain = new List<VesselType>();

        foreach (var vesselTypeDataModel in dockDataModel.VesselTypes)
        {
            var vesselTypeDomain = _vesselTypeMapper.ToDomain(vesselTypeDataModel);
            if (vesselTypeDomain != null)
                vesselTypesDomain.Add(vesselTypeDomain);
        }

        var dock = _dockFactory.NewDock(
            dockId, dockName, location, length, depth, maxDraft, vesselTypesDomain
        );

        dock.Id = dockDataModel.Id;

        return dock;
    }
    
    public Dock? ToDomaiN(DockDataModel? dockDataModel)
    {
        if (dockDataModel == null)
        {
            return null;
        }
        var dockId = DockId.Create(dockDataModel.DockId);
        var dockName = DockName.Create(dockDataModel.DockName);
        var location = Location.Create(dockDataModel.Location);
        var length = Length.Create(dockDataModel.Length);
        var depth = Depth.Create(dockDataModel.Depth);
        var maxDraft = MaxDraft.Create(dockDataModel.MaxDraft);
        List<VesselType> vesselTypesDomain = new List<VesselType>();

        foreach (var vesselTypeDataModel in dockDataModel.VesselTypes)
        {
            var vesselTypeDomain = _vesselTypeMapper.ToDomain(vesselTypeDataModel);
            if (vesselTypeDomain != null)
                vesselTypesDomain.Add(vesselTypeDomain);
        }

        var dock = _dockFactory.NewDock(
            dockId, dockName, location, length, depth, maxDraft, vesselTypesDomain
        );

        dock.Id = dockDataModel.Id;

        return dock;
    }
    
    /// <summary>
    /// Converts a collection of DockDataModel instances to a collection of Dock domain entities.
    /// </summary>
    /// <param name="docksDataModel"> The collection of DockDataModel instances to convert. </param>
    /// <returns> A collection of corresponding Dock domain entities. </returns>
    public IEnumerable<Dock> ToDomain(IEnumerable<DockDataModel> docksDataModel)
    {
        var docksDomain = new List<Dock>();

        foreach (var dockDataModel in docksDataModel)
        {
            Dock? dockDomain = ToDomain(dockDataModel);
            if (dockDomain != null) docksDomain.Add(dockDomain);
        }

        return docksDomain;
    }


    /// <summary>
    /// Converts a Dock domain entity to a DockDataModel.
    /// </summary>
    /// <param name="dock"> The Dock domain entity to convert. </param>
    /// <returns> The corresponding DockDataModel. </returns>
    public DockDataModel 
        ToDataModel(Dock dock)
    {
        List<VesselTypeModel> vesselTypeModels = new List<VesselTypeModel>();
        foreach (var vesselType in dock.VesselTypes)
        {
            VesselTypeModel vesselTypeDataModel = _vesselTypeMapper.ToDataModel(vesselType);
            vesselTypeModels.Add(vesselTypeDataModel);
        }
        DockDataModel dockDataModel = new DockDataModel(dock, vesselTypeModels);

        return dockDataModel;
    }
    
    public DockDataModel? ToDataModeL(Dock? dock) {
        if (dock == null)
        {
            return null;
        }
        List<VesselTypeModel> vesselTypeModels = new List<VesselTypeModel>();
        foreach (var vesselType in dock.VesselTypes)
        {
            VesselTypeModel vesselTypeDataModel = _vesselTypeMapper.ToDataModel(vesselType);
            vesselTypeModels.Add(vesselTypeDataModel);
        }
        DockDataModel dockDataModel = new DockDataModel(dock, vesselTypeModels);

        return dockDataModel;
    }
    
    /// <summary>
    /// Updates an existing DockDataModel with values from a Dock domain entity.
    /// </summary>
    /// <param name="dockDataModel"> The DockDataModel to update. </param>
    /// <param name="dock"> The Dock domain entity providing the new values. </param>
    /// <returns> True if the update was successful. </returns>
    public bool UpdateDataModel(DockDataModel dockDataModel, Dock dock)
    {
        dockDataModel.DockId = dock.GetDockId().Value;
        dockDataModel.DockName = dock.GetDockName().Value;
        dockDataModel.Location = dock.GetLocation().Value;
        dockDataModel.Length = dock.GetLength().Value;
        dockDataModel.Depth = dock.GetDepth().Value;
        dockDataModel.MaxDraft = dock.GetMaxDraft().Value;
        
        List<VesselType> vesselTypes = dock.GetVesselTypes().ToList();
        List<VesselTypeModel> vesselTypeModels = new List<VesselTypeModel>();
        foreach (var vesselType in vesselTypes)
        {
            VesselTypeModel vesselTypeDataModel = _vesselTypeMapper.ToDataModel(vesselType);
            vesselTypeModels.Add(vesselTypeDataModel);
        }
        dockDataModel.VesselTypes = vesselTypeModels;
        
        return true;
    }
    
    /// <summary>
    /// Convert single domain object to DTO
    /// </summary>
    public DockDTO ToDTO(Dock? dock)
    {
        if (dock == null) throw new ArgumentNullException(nameof(dock));
        
        List<string> vesselTypes = new List<string>();
        foreach (var vesselType in dock.VesselTypes)
        {
            vesselTypes.Add(vesselType.GetVesselTypeName().Value);
        }

        DockDTO dockDto = new DockDTO(
            dock.GetDockId().Value, 
            dock.GetDockName().Value,
            dock.GetLocation().Value,
            dock.GetLength().Value,
            dock.GetDepth().Value,
            dock.GetMaxDraft().Value,
            vesselTypes);

        return dockDto;
    }

    /// <summary>
    /// Convert list of domain objects to list of DTOs
    /// </summary>
    public IEnumerable<DockDTO> ToDTO(IEnumerable<Dock> docks)
    {
        List<DockDTO> docksDto = new List<DockDTO>();

        foreach (Dock dock in docks)
        {
            DockDTO dockDto = ToDTO(dock);

            docksDto.Add(dockDto);
        }

        return docksDto;
    }
    
    /// <summary>
    /// Update existing domain object with DTO values
    /// </summary>
    /// <param name="dock">The existing Dock entity to update</param>
    /// <param name="dockDto">The DockDTO containing updated values</param>
    /// <param name="vesselTypes">Optional list of VesselType entities to associate with the Dock</param>
    /// <returns>The updated Dock entity</returns>
    public Dock UpdateToDomain(Dock dock, DockDTO dockDto, IEnumerable<VesselType> vesselTypes)
    {
        if (dock == null) throw new ArgumentNullException(nameof(dock));
        if (dockDto == null) throw new ArgumentNullException(nameof(dockDto));

        dock.UpdateDockName(DockName.Create(dockDto.DockName));
        dock.UpdateLocation(Location.Create(dockDto.Location));
        dock.UpdateLength(Length.Create(dockDto.Length));
        dock.UpdateDepth(Depth.Create(dockDto.Depth));
        dock.UpdateMaxDraft(MaxDraft.Create(dockDto.MaxDraft));

        var vesselTypesList = vesselTypes.ToList();
        dock.UpdateVesselTypes(vesselTypesList);

        return dock;

    }

    /// <summary>
    /// Converts a DockDTO and VesselTypes directly to a Dock domain entity.
    /// </summary>
    public Dock ToDomain(DockDTO dockDto, List<VesselType> vesselTypes)
    {
        var dockId = DockId.Create(dockDto.DockId);
        var dockName = DockName.Create(dockDto.DockName);
        var location = Location.Create(dockDto.Location);
        var length = Length.Create(dockDto.Length);
        var depth = Depth.Create(dockDto.Depth);
        var maxDraft = MaxDraft.Create(dockDto.MaxDraft);
        var dock = _dockFactory.NewDock(dockId, dockName, location, length, depth, maxDraft, vesselTypes);
        return dock;
    }

}