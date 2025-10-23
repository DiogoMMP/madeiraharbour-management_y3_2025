namespace Domain.Model.ShippingAgentRepresentative.Entities;
using System.ComponentModel.DataAnnotations;
using Domain.Model.Shared;
using Domain.Model.ShippingAgentRepresentative.ValueObjects;
using Domain.Model.ShippingAgent.Entities;


/// <summary>
/// Represents a Shipping Agent Representative entity with properties such as ID, Name, and associated Shipping Agent.
/// </summary>
public class ShippingAgentRepresentative
{
    /// <summary>
    /// Persistence ID for the ShippingAgentRepresentativeId value object.
    /// </summary>
    private long id { get; set; }
    
    /// <summary>
    /// The unique identifier for the Shipping Agent Representative.
    /// </summary>
    [Key]
    public ShippingAgentRepresentativeId ShippingAgentRepresentativeId { get; private set; }
    
    /// <summary>
    /// The name of the Shipping Agent Representative.
    /// </summary>
    public Name Name { get; private set; }
    
    /// <summary>
    /// The associated Shipping Agent.
    /// </summary>
    public ShippingAgent ShippingAgent { get; private set; }

    /// <summary>
    /// Private constructor for ORM.
    /// </summary>
    private ShippingAgentRepresentative()
    {
        // For ORM - initialize non-nullable properties to satisfy nullable analysis
        ShippingAgentRepresentativeId = null!;
        Name = null!;
        ShippingAgent = null!;
    }

    /// <summary>
    /// Constructor to create a Shipping Agent Representative with the provided ID, Name, and associated Shipping Agent.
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
    public ShippingAgentRepresentative(ShippingAgentRepresentativeId shippingAgentRepresentativeId, Name name, ShippingAgent shippingAgent)
    {
        ShippingAgent = shippingAgent;
        ShippingAgentRepresentativeId = shippingAgentRepresentativeId;
        Name = name;
    }
    
    /// <summary>
    /// Get the Name of the Shipping Agent Representative.
    /// </summary>
    /// <returns>
    /// The Name of the Shipping Agent Representative.
    /// </returns>
    public Name GetName() => Name;
    
    /// <summary>
    /// Get the Shipping Agent Representative ID.
    /// </summary>
    /// <returns>
    /// The Shipping Agent Representative ID.
    /// </returns>
    public ShippingAgentRepresentativeId GetShippingAgentRepresentativeId() => ShippingAgentRepresentativeId;
    
    /// <summary>
    /// Update the Name of the Shipping Agent Representative.
    /// </summary>
    /// <param name="name">
    /// The new Name for the Shipping Agent Representative.
    /// </param>
    public void UpdateName(Name name)
    {
        Name = name;
    }
    
    /// <summary>
    /// Update the Shipping Agent Representative ID.
    /// </summary>
    /// <param name="shippingAgentRepresentativeId">
    /// The new Shipping Agent Representative ID.
    /// </param>
    public void UpdateShippingAgentRepresentativeId(ShippingAgentRepresentativeId shippingAgentRepresentativeId)
    {
        ShippingAgentRepresentativeId = shippingAgentRepresentativeId;
    }
    
}