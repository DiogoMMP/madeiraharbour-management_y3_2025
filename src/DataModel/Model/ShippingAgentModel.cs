using Domain.Model.Shared;
using Domain.Model.ShippingAgent.ValueObjects;

namespace DataModel.Model;

using Domain.Model.ShippingAgent.Entities;

/// <summary>
/// Persistence model for a Shipping Agent.
/// Mirrors the domain entity shape using simple types for persistence.
/// </summary>
public class ShippingAgentModel
{
    /// <summary>
    /// EF Core primary key (database id)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Business identifier for the Shipping Agent (string form of the value object).
    /// </summary>
    public string ShippingAgentId { get; set; } = string.Empty;

    /// <summary>
    /// Name of the Shipping Agent.
    /// </summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>
    /// Protected parameterless constructor for ORM.
    /// </summary>
    public ShippingAgentModel() { }

    /// <summary>
    /// Constructor to create a ShippingAgentModel from a ShippingAgent domain entity.
    /// </summary>
    /// <param name="domain">
    /// The ShippingAgent domain entity to convert.
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown if the provided domain entity is null.
    /// </exception>
    public ShippingAgentModel(ShippingAgent domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));

        ShippingAgentId = domain.GetShippingAgentId().ToString() ?? string.Empty;
        Name = domain.GetName().ToString() ?? string.Empty;
    }
    
}