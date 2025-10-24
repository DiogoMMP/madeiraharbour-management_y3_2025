using Domain.Model.Shared;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgentRepresentative.Entities;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;

namespace Domain.Factories;

public interface IShippingAgentRepresentativeFactory
{
    public ShippingAgentRepresentative NewShippingAgentRepresentative(ShippingAgentRepresentativeId shippingAgentRepresentativeId, Name name, ShippingAgent shippingAgent);
}