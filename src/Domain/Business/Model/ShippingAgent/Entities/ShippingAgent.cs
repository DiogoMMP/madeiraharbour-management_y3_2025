using Domain.Model.Shared;
using Domain.Model.ShippingAgent.ValueObjects;

namespace Domain.Model.ShippingAgent.Entities;

public class ShippingAgent
{
    /// <summary>
    /// Persistence ID for the ShippingAgent entity.
    /// </summary>
    private long Id { get; set; }
    
    /// <summary>
    /// ID for the ShippingAgent entity.
    /// </summary>
    public ShippingAgentId ShippingAgentId { get; private set; } = null!;
  
    /// <summary>
    /// The unique identifier for the ShippingAgent entity.
    /// </summary>
    public Name Name { get; private set; } = null!;
  
    /// <summary>
    /// Private constructor for ORM frameworks.
    /// </summary>
    private ShippingAgent()
    {
    }
    
    /// <summary>
    /// Constructor for creating a ShippingAgent entity.
    /// </summary>
    /// <param name="shippingAgentId">
    /// The unique identifier for the ShippingAgent entity.
    /// </param>
    /// <param name="name">
    /// The name of the ShippingAgent.
    /// </param>
    public ShippingAgent(ShippingAgentId shippingAgentId, Name name)
    {
        ShippingAgentId = shippingAgentId;
        Name = name;
    }
    
    /// <summary>
    /// Updates the name of the ShippingAgent.
    /// </summary>
    /// <param name="name">
    /// The new name for the ShippingAgent.
    /// </param>
    public void UpdateName(Name name)
    {
        Name = name;
    }
    
    /// <summary>
    /// Updates the persistence ID of the ShippingAgent.
    /// </summary>
    /// <param name="shippingAgentId">
    /// The new persistence ID for the ShippingAgent.   
    /// </param>
    public void UpdateId(long shippingAgentId) 
    {
        Id = shippingAgentId;
    }
    
    /// <summary>
    /// Retrieves the ShippingAgentId of the ShippingAgent.
    /// </summary>
    /// <returns>
    /// The ShippingAgentId.
    /// </returns>
    public ShippingAgentId GetShippingAgentId()
    {
        return ShippingAgentId;
    }
    
    /// <summary>
    /// Retrieves the Name of the ShippingAgent.
    /// </summary>
    /// <returns>
    /// The Name.
    /// </returns>
    public Name GetName()
    {
        return Name;
    }
}