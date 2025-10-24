using System.ComponentModel.DataAnnotations;
using Domain.Model.PortAuthorityOfficer.ValueObjects;

namespace Domain.Model.PortAuthorityOfficer.Entities;

/// <summary>
/// Represents a Port Authority Officer entity.
/// </summary>
public class PortAuthorityOfficer{
    
    /// <summary>
    /// The unique identifier for the ORM.
    /// </summary>
    /// <returns></returns>
    private long id { get; set; }
    
    /// <summary>
    /// The unique identifier for the Port Authority Officer.
    /// </summary>
    [Key]
    public PortAuthorityOfficerId PortAuthorityOfficerId { get; private set;  }
    
    /// <summary>
    /// Constructor for PortAuthorityOfficer.
    /// </summary>
    public PortAuthorityOfficer(PortAuthorityOfficerId portAuthorityOfficerId)
    {
        PortAuthorityOfficerId = portAuthorityOfficerId;
    }
    
    /// <summary>
    /// Get the Port Authority Officer ID.
    /// </summary>
    /// <returns>
    /// The Port Authority Officer ID.
    /// </returns>
    public PortAuthorityOfficerId GetPortAuthorityOfficerId() => PortAuthorityOfficerId;
    
}