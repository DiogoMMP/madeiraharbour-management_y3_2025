namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object for Shipping Agent
/// </summary>
public class ShippingAgentDTO
{
    /// <summary>
    /// ID of the Shipping Agent
    /// </summary>
    public string ShippingAgentId { get; set; } 
    
    /// <summary>
    /// Name of the Shipping Agent
    /// </summary>
    public string Name { get; set; } 
    
    /// <summary>
    /// Constructor for ShippingAgentDTO
    /// </summary>
    public ShippingAgentDTO()
    {
        ShippingAgentId = string.Empty;
        Name = string.Empty;
    }
    
    /// <summary>
    /// Constructor for ShippingAgentDTO with parameters
    /// </summary>
    public ShippingAgentDTO(string shippingAgentId, string name)
    {
        ShippingAgentId = shippingAgentId;
        Name = name;
    }
}