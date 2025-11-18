namespace DataModel.Model;

using System.ComponentModel.DataAnnotations;
using DTO;
using Domain.Model.PortAuthorityOfficer.Entities;

/// <summary>
/// Persistence model for Port Authority Officer.
/// Mirrors <see cref="PortAuthorityOfficerDTO"/>.
/// </summary>
public class PortAuthorityOfficerModel
{
    /// <summary>
    /// Primary key for persistence (database id)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Port Authority Officer ID
    /// </summary>
    public string PortAuthorityOfficerId { get; set; } = string.Empty;

    /// <summary>
    /// Port Authority Officer Name
    /// </summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>
    /// Constructor for PortAuthorityOfficerModel persistence model
    /// </summary>
    protected PortAuthorityOfficerModel() { }

    /// <summary>
    /// Constructor for PortAuthorityOfficerModel from domain entity
    /// </summary>
    /// <param name="domain">
    /// Port Authority Officer domain entity
    /// </param>
    public PortAuthorityOfficerModel(PortAuthorityOfficer domain)
    {
        PortAuthorityOfficerId = domain.GetPortAuthorityOfficerId().ToString() ?? string.Empty;
        Name = domain.GetPortAuthorityOfficerName().ToString() ?? string.Empty;
    }
}
