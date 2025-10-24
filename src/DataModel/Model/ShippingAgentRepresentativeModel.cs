using DataModel.DTO;
using Domain.Model.ShippingAgent.Entities;
using Domain.Model.ShippingAgentRepresentative.Entities;

namespace DataModel.Model;

/// <summary>
/// Persistence model for Shipping Agent Representative.
/// Mirrors <see cref="ShippingAgentRepresentativeDTO"/>.
/// </summary>
public class ShippingAgentRepresentativeModel
{
    /// <summary>
    /// Shipping Agent Representative ID
    /// </summary>
    public string ShippingAgentRepresentativeId { get; set; } = string.Empty;
    /// <summary>
    /// Name of the Shipping Agent Representative
    /// </summary>
    public string Name { get; set; } = string.Empty;
    /// <summary>
    /// Shipping Agent ID associated with the Representative
    /// </summary>
    public string ShippingAgentId { get; set; } = string.Empty;

    /// <summary>
    /// Constructor for ShippingAgentRepresentativeModel persistence model
    /// </summary>
    protected ShippingAgentRepresentativeModel() { }

    /// <summary>
    /// Constructor for ShippingAgentRepresentativeModel from domain entity
    /// </summary>
    /// <param name="domain">
    /// Shipping Agent Representative domain entity
    /// </param>
    public ShippingAgentRepresentativeModel(ShippingAgentRepresentative domain)
    {
        ShippingAgentRepresentativeId = domain.GetShippingAgentRepresentativeId().ToString() ?? string.Empty;
        Name = domain.GetName().ToString() ?? string.Empty;
        ShippingAgentId = domain.ShippingAgent.ShippingAgentId.ToString() ?? string.Empty;
    }
}
