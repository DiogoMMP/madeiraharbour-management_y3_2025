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
    /// EF Core primary key
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Shipping Agent Representative ID
    /// </summary>
    public string ShippingAgentRepresentativeId { get; set; } = string.Empty;
    
    /// <summary>
    /// Name of the Shipping Agent Representative
    /// </summary>
    public string Name { get; set; } = string.Empty;
    
    /// <summary>
    /// Associated Shipping Agent
    /// </summary>
    public ShippingAgentModel ShippingAgent { get; set; } = null!;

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
    /// <param name="shippingAgentModel">
    /// Associated Shipping Agent model
    /// </param>
    public ShippingAgentRepresentativeModel(ShippingAgentRepresentative domain, ShippingAgentModel shippingAgentModel)
    {
        ShippingAgentRepresentativeId = domain.GetShippingAgentRepresentativeId().ToString() ?? string.Empty;
        Name = domain.GetName().ToString() ?? string.Empty;
        ShippingAgent = shippingAgentModel;
    }
}
