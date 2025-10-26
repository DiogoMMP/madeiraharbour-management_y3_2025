using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.Shared;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;

namespace DataModel.Mapper;

/// <summary>
/// Mapper for Shipping Agent Representative between Domain and Data Model.
/// </summary>
public class ShippingAgentRepresentativeMapper
{
    /// <summary>
    /// Factory for creating Shipping Agent Representative domain entities.
    /// </summary>
    private readonly IShippingAgentRepresentativeFactory _shippingAgentRepresentativeFactory;
    
    /// <summary>
    /// Mapper for Shipping Agent between Domain and Data Model.
    /// </summary>
    private readonly ShippingAgentMapper _shippingAgentMapper;
    
    /// <summary>
    /// Constructor to initialize the mapper with required dependencies.
    /// </summary>
    public ShippingAgentRepresentativeMapper(IShippingAgentRepresentativeFactory shippingAgentRepresentativeFactory,
        ShippingAgentMapper shippingAgentMapper)
    {
        _shippingAgentRepresentativeFactory = shippingAgentRepresentativeFactory;
        _shippingAgentMapper = shippingAgentMapper;
    }
    
    /// <summary>
    /// Converts a Shipping Agent Representative data model to its corresponding domain entity.
    /// </summary>
    /// <param name="model">The Shipping Agent Representative data model.</param>
    /// <returns>The corresponding Shipping Agent Representative domain entity.</returns>
    public ShippingAgentRepresentative ToDomain(ShippingAgentRepresentativeModel model)
    {
        if (model == null) throw new ArgumentNullException(nameof(model), "ShippingAgentRepresentativeModel is null when mapping to domain.");

        var shippingAgentRepresentativeId = new ShippingAgentRepresentativeId(model.ShippingAgentRepresentativeId);
        var name = new Name(model.Name);

        if (model.ShippingAgent == null)
            throw new ArgumentException("ShippingAgentRepresentativeModel.ShippingAgent is null; cannot map representative without agent.");

        var shippingAgent = _shippingAgentMapper.ToDomain(model.ShippingAgent);
        
        var shippingAgentRepresentative = _shippingAgentRepresentativeFactory.NewShippingAgentRepresentative(
            shippingAgentRepresentativeId, name, shippingAgent
        );

        return shippingAgentRepresentative;
    }
    
    /// <summary>
    /// Converts a collection of Shipping Agent Representative data models to their corresponding domain entities.
    /// </summary>
    /// <param name="representativeModels">The collection of Shipping Agent Representative data models.</param>
    /// <returns>The collection of corresponding Shipping Agent Representative domain entities.</returns>
    public IEnumerable<ShippingAgentRepresentative> ToDomain(IEnumerable<ShippingAgentRepresentativeModel> representativeModels)
    {
        if (representativeModels == null) throw new ArgumentNullException(nameof(representativeModels));

        var representativesDomain = new List<ShippingAgentRepresentative>();
        foreach (var representativeModel in representativeModels)
        {
            if (representativeModel == null) continue;
            // if a model lacks the ShippingAgent navigation, skip or throw depending on desired behaviour
            if (representativeModel.ShippingAgent == null)
                continue;

            ShippingAgentRepresentative representativeDomain = ToDomain(representativeModel);
            representativesDomain.Add(representativeDomain);
        }

        return representativesDomain;
    }

    /// <summary>
    /// Converts a Shipping Agent Representative domain entity to its corresponding data model.
    /// </summary>
    /// <param name="representative">The Shipping Agent Representative domain entity.</param>
    /// <returns>The corresponding Shipping Agent Representative data model.</returns>
    public ShippingAgentRepresentativeModel ToDataModel(ShippingAgentRepresentative representative)
    {
        var shippingAgentModel = _shippingAgentMapper.ToDataModel(representative.ShippingAgent);
        
        var representativeModel = new ShippingAgentRepresentativeModel(representative, shippingAgentModel);

        return representativeModel;
    }
    
    /// <summary>
    /// Converts a Shipping Agent Representative domain entity to its corresponding DTO.
    /// </summary>
    /// <param name="representative">The Shipping Agent Representative domain entity.</param>
    /// <returns>The corresponding Shipping Agent Representative DTO.</returns>
    public ShippingAgentRepresentativeDTO ToDTO(ShippingAgentRepresentative? representative)
    {
        if (representative == null) throw new ArgumentNullException(nameof(representative));
        
        var representativeDto = new ShippingAgentRepresentativeDTO(
            representative.GetShippingAgentRepresentativeId().Value ?? string.Empty,
            representative.GetName().Value ?? string.Empty,
            representative.ShippingAgent.GetShippingAgentId().Value ?? string.Empty
        ); ;

        return representativeDto;
    }

    /// <summary>
    /// Converts a collection of Shipping Agent Representative domain entities to their corresponding DTOs.
    /// </summary>
    /// <param name="representatives">The collection of Shipping Agent Representative domain entities.</param>
    /// <returns>The collection of corresponding Shipping Agent Representative DTOs.</returns>
    public IEnumerable<ShippingAgentRepresentativeDTO> ToDTO(IEnumerable<ShippingAgentRepresentative> representatives)
    {
        var representativesDto = new List<ShippingAgentRepresentativeDTO>();

        foreach (var representative in representatives)
        {
            ShippingAgentRepresentativeDTO representativeDto = ToDTO(representative);
            representativesDto.Add(representativeDto);
        }

        return representativesDto;
    }
    
    /// <summary>
    /// Converts a Shipping Agent Representative DTO to its corresponding domain entity.
    /// </summary>
    /// <param name="representativeDto">The Shipping Agent Representative DTO.</param>
    /// <param name="shippingAgent">The associated Shipping Agent domain entity.</param>
    /// <returns>The corresponding Shipping Agent Representative domain entity.</returns>
    public ShippingAgentRepresentative ToDomain(ShippingAgentRepresentativeDTO representativeDto, ShippingAgent shippingAgent)
    {
        var shippingAgentRepresentativeId = new ShippingAgentRepresentativeId(representativeDto.ShippingAgentRepresentativeId);
        var name = new Name(representativeDto.Name);
        
        var shippingAgentRepresentative = _shippingAgentRepresentativeFactory.NewShippingAgentRepresentative(
            shippingAgentRepresentativeId, name, shippingAgent
        );

        return shippingAgentRepresentative;
    }
}