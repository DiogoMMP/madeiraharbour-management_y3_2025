using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.Shared;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgent.ValueObjects;

namespace DataModel.Mapper;

/// <summary>
/// Mapper for ShippingAgent between Domain, Data Model, and DTO.
/// </summary>
public class ShippingAgentMapper
{
    /// <summary>
    /// Factory for creating ShippingAgent domain entities.
    /// </summary>
    private readonly IShippingAgentFactory _shippingAgentFactory;

    /// <summary>
    /// Constructor for ShippingAgentMapper.
    /// </summary>
    /// <param name="shippingAgentFactory">Factory for creating ShippingAgent domain entities.</param>
    public ShippingAgentMapper(IShippingAgentFactory shippingAgentFactory)
    {
        _shippingAgentFactory = shippingAgentFactory;
    }

    /// <summary>
    /// Converts a ShippingAgentModel to a ShippingAgent domain entity.
    /// </summary>
    /// <param name="shippingAgentModel">The ShippingAgentModel to convert.</param>
    /// <returns>The corresponding ShippingAgent domain entity.</returns>
    public ShippingAgent ToDomain(ShippingAgentModel shippingAgentModel)
    {
        if (shippingAgentModel == null)
            throw new ArgumentNullException(nameof(shippingAgentModel), "ShippingAgentModel is null when mapping to domain.");

        var agentId = new ShippingAgentId(shippingAgentModel.ShippingAgentId);
        var agentName = new Name(shippingAgentModel.Name);

        var agent = _shippingAgentFactory.NewShippingAgent(agentId, agentName);

        return agent;
    }

    /// <summary>
    /// Converts a collection of ShippingAgentModel to a collection of ShippingAgent domain entities.
    /// </summary>
    /// <param name="agentsModel">The collection of ShippingAgentModel to convert.</param>
    /// <returns>The corresponding collection of ShippingAgent domain entities.</returns>
    public IEnumerable<ShippingAgent> ToDomain(IEnumerable<ShippingAgentModel> agentsModel)
    {
        if (agentsModel == null) throw new ArgumentNullException(nameof(agentsModel));

        var agentsDomain = new List<ShippingAgent>();
        foreach (var agentModel in agentsModel)
        {
            if (agentModel == null) continue;
            ShippingAgent agentDomain = ToDomain(agentModel);
            agentsDomain.Add(agentDomain);
        }

        return agentsDomain;
    }

    /// <summary>
    /// Converts a ShippingAgent domain entity to a ShippingAgentModel.
    /// </summary>
    /// <param name="agent">The ShippingAgent domain entity to convert.</param>
    /// <returns>The corresponding ShippingAgentModel.</returns>
    public ShippingAgentModel ToDataModel(ShippingAgent agent)
    {
        var agentModel = new ShippingAgentModel(agent);
        return agentModel;
    }

    /// <summary>
    /// Converts a ShippingAgent domain entity to a ShippingAgentDTO.
    /// </summary>
    /// <param name="agent">The ShippingAgent domain entity to convert.</param>
    /// <returns>The corresponding ShippingAgentDTO.</returns>
    public ShippingAgentDTO ToDTO(ShippingAgent? agent)
    {
        if (agent == null)
            return new ShippingAgentDTO();

        var agentDto = new ShippingAgentDTO(agent.ShippingAgentId?.ToString() ?? string.Empty, agent.Name?.ToString() ?? string.Empty);

        return agentDto;
    }

    /// <summary>
    /// Converts a collection of ShippingAgent domain entities to a collection of ShippingAgentDTOs.
    /// </summary>
    /// <param name="agents">The collection of ShippingAgent domain entities to convert.</param>
    /// <returns>The corresponding collection of ShippingAgentDTOs.</returns>
    public IEnumerable<ShippingAgentDTO> ToDTO(IEnumerable<ShippingAgent> agents)
    {
        var agentsDto = new List<ShippingAgentDTO>();

        foreach (var agent in agents)
        {
            ShippingAgentDTO agentDto = ToDTO(agent);
            agentsDto.Add(agentDto);
        }

        return agentsDto;
    }

    /// <summary>
    /// Converts a ShippingAgentDTO to a ShippingAgent domain entity.
    /// </summary>
    /// <param name="agentDto">The ShippingAgentDTO to convert.</param>
    /// <returns>The corresponding ShippingAgent domain entity.</returns>
    public ShippingAgent ToDomain(ShippingAgentDTO agentDto)
    {
        var agentId = new ShippingAgentId(agentDto.ShippingAgentId);
        var agentName = new Name(agentDto.Name);

        var agent = _shippingAgentFactory.NewShippingAgent(agentId, agentName);

        return agent;
    }
}