namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object representing a shipping agent representative.
/// </summary>
public class ShippingAgentRepresentativeDTO
{
    /// <summary>
    /// Unique identifier for the shipping agent representative.
    /// </summary>
    public string ShippingAgentRepresentativeId { get; set; } = string.Empty; 
    /// <summary>
    /// Name of the shipping agent representative.
    /// </summary>
    public string Name { get; set; } = string.Empty; 
    /// <summary>
    /// Contact information for the shipping agent representative.
    /// </summary>
    public string ShippingAgentId { get; set; } = string.Empty; 
    
    /// <summary>
    /// Parameterless constructor for serialization/deserialization.
    /// </summary>
    public ShippingAgentRepresentativeDTO()
    {
        ShippingAgentRepresentativeId = string.Empty;
        Name = string.Empty;
        ShippingAgentId = string.Empty;
    }
    
    /// <summary>
    /// Constructor to initialize properties.
    /// </summary>
    /// <param name="shippingAgentRepresentativeId">
    /// Unique identifier for the shipping agent representative.
    /// </param>
    /// <param name="name">
    /// Name of the shipping agent representative.
    /// </param>
    /// <param name="shippingAgentId">
    /// Contact information for the shipping agent representative.
    /// </param>
    public ShippingAgentRepresentativeDTO(string shippingAgentRepresentativeId, string name, string shippingAgentId)
    {
        ShippingAgentRepresentativeId = shippingAgentRepresentativeId;
        Name = name;
        ShippingAgentId = shippingAgentId;
    }
}