using Domain.Model.Shared;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgent.ValueObjects;

namespace Domain.Factories;

/// <summary>
/// Factory class for creating ShippingAgent instances.
/// </summary>
public class ShippingAgentFactory : IShippingAgentFactory
{
    /// <summary>
    /// Creates a new ShippingAgent instance with the provided ID and Name.
    /// </summary>
    /// <param name="shippingAgentId">
    /// The unique identifier for the Shipping Agent.
    /// </param>
    /// <param name="name">
    /// The name of the Shipping Agent.
    /// </param>
    /// <returns>
    /// A new instance of ShippingAgent.
    /// </returns>
    public ShippingAgent NewShippingAgent(ShippingAgentId shippingAgentId, Name name)
    {
        return new ShippingAgent(shippingAgentId, name);
    }
}