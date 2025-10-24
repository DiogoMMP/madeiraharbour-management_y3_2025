

using Domain.Model.Shared;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;

namespace Domain.Factories;

public class ShippingAgentRepresentativeFactory : IShippingAgentRepresentativeFactory
{
    /// <summary>
    /// Creates a new ShippingAgentRepresentative entity.
    /// </summary>
    /// <param name="shippingAgentRepresentativeId">
    /// The unique identifier for the Shipping Agent Representative.
    /// </param>
    /// <param name="name">
    /// The name of the Shipping Agent Representative.
    /// </param>
    /// <param name="shippingAgent">
    /// The associated Shipping Agent.
    /// </param>
    /// <returns>
    /// A new instance of ShippingAgentRepresentative.
    /// </returns>
    public ShippingAgentRepresentative NewShippingAgentRepresentative(ShippingAgentRepresentativeId shippingAgentRepresentativeId,
        Name name, ShippingAgent shippingAgent)
    {
        return new ShippingAgentRepresentative(shippingAgentRepresentativeId, name, shippingAgent);
    }
}