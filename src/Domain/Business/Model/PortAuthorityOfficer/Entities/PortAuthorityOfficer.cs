using System.ComponentModel.DataAnnotations;
using Domain.Model.PortAuthorityOfficer.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Model.PortAuthorityOfficer.Entities;

/// <summary>
/// Represents a Port Authority Officer entity.
/// </summary>
public class PortAuthorityOfficer{
    
    /// <summary>
    /// The unique identifier for the Port Authority Officer.
    /// </summary>
    public PortAuthorityOfficerId PortAuthorityOfficerId { get; private set;  }
    
    /// <summary>
    /// The name of the Port Authority Officer.
    /// </summary>  
    public Name PortAuthorityOfficerName { get; private set; }
    
    /// <summary>
    /// Constructor for PortAuthorityOfficer entity.
    /// </summary>
    public PortAuthorityOfficer(PortAuthorityOfficerId portAuthorityOfficerId, Name portAuthorityOfficerName)
    {
        PortAuthorityOfficerId = portAuthorityOfficerId;
        PortAuthorityOfficerName = portAuthorityOfficerName;
    }
    
    /// <summary>
    /// Get the Port Authority Officer ID.
    /// </summary>
    /// <returns>
    /// The Port Authority Officer ID.
    /// </returns>
    public PortAuthorityOfficerId GetPortAuthorityOfficerId() => PortAuthorityOfficerId;
    
    /// <summary>
    /// Get the Port Authority Officer Name.
    /// </summary>
    /// <returns>
    /// The Port Authority Officer Name.
    /// </returns>
    public Name GetPortAuthorityOfficerName() => PortAuthorityOfficerName;
    
}