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
        var dockDistance = DockDistance.Create(dockDataModel.DockDistance);
        List<VesselType> vesselTypesDomain = new List<VesselType>();

        foreach (var vesselTypeDataModel in dockDataModel.VesselTypes)
        {
            var vesselTypeDomain = _vesselTypeMapper.ToDomain(vesselTypeDataModel);
            if (vesselTypeDomain != null)
                vesselTypesDomain.Add(vesselTypeDomain);
        }

        var dock = _dockFactory.NewDock(
            dockId, dockName, location, length, depth, maxDraft, dockDistance, vesselTypesDomain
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
            Dock dockDomain = ToDomain(dockDataModel);
            docksDomain.Add(dockDomain);
        }

        return docksDomain;
    }


    /// <summary>
    /// Converts a Dock domain entity to a DockDataModel.
    /// </summary>
    /// <param name="dock"> The Dock domain entity to convert. </param>
    /// <returns> The corresponding DockDataModel. </returns>
    public DockDataModel ToDataModel(Dock dock)
    {
        DockDataModel dockDataModel = new DockDataModel(dock);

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
        dockDataModel.DockDistance = dock.GetDockDistance().Value;
        
        List<VesselType> vesselTypes = dock.GetVesselTypes().ToList();
        List<VesselTypeDataModel> vesselTypeDataModels = new List<VesselTypeDataModel>();
        foreach (var vesselType in vesselTypes)
        {
            VesselTypeDataModel vesselTypeDataModel = _vesselTypeMapper.ToDataModel(vesselType);
            vesselTypeDataModels.Add(vesselTypeDataModel);
        }
        dockDataModel.VesselTypes = vesselTypeDataModels;
        
        return true;
    }

}