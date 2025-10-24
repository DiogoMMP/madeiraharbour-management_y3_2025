using Domain.Model.Shared;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgent.ValueObjects;

namespace Domain.Factories;

public interface IShippingAgentFactory
{
    public ShippingAgent NewShippingAgent(ShippingAgentId shippingAgentId, Name name);
}