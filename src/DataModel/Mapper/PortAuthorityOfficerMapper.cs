using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;
using Domain.Model.Shared;

namespace DataModel.Mapper;

/// <summary>
/// Mapper for PortAuthorityOfficer between Domain, DataModel, and DTO.
/// </summary>
public class PortAuthorityOfficerMapper
{
    /// <summary>
    /// Factory for creating PortAuthorityOfficer domain entities.
    /// </summary>
    private readonly IPortAuthorityOfficerFactory _officerFactory;

    /// <summary>
    /// Constructor for PortAuthorityOfficerMapper.
    /// </summary>
    public PortAuthorityOfficerMapper(IPortAuthorityOfficerFactory officerFactory)
    {
        _officerFactory = officerFactory;
    }

    /// <summary>
    /// Maps a PortAuthorityOfficerModel to a PortAuthorityOfficer domain entity.
    /// Returns null when the model is null.
    /// </summary>
    public PortAuthorityOfficer? ToDomain(PortAuthorityOfficerModel? officerModel)
    {
        if (officerModel == null) return null;

        var officerId = new PortAuthorityOfficerId(officerModel.PortAuthorityOfficerId);
        var name = new Name(officerModel.Name);
        return _officerFactory.NewPortAuthorityOfficer(officerId, name);
    }

    /// <summary>
    /// Maps a collection of PortAuthorityOfficerModel to a collection of PortAuthorityOfficer domain entities.
    /// Handles null elements gracefully.
    /// </summary>
    public IEnumerable<PortAuthorityOfficer> ToDomain(IEnumerable<PortAuthorityOfficerModel>? officersModel)
    {
        var officersDomain = new List<PortAuthorityOfficer>();
        if (officersModel == null) return officersDomain;

        foreach (var officerModel in officersModel)
        {
            var officerDomain = ToDomain(officerModel);
            if (officerDomain != null) officersDomain.Add(officerDomain);
        }
        return officersDomain;
    }

    /// <summary>
    /// Maps a PortAuthorityOfficer domain entity to a PortAuthorityOfficerModel.
    /// </summary>
    public PortAuthorityOfficerModel ToDataModel(PortAuthorityOfficer officer)
    {
        return new PortAuthorityOfficerModel(officer);
    }

    /// <summary>
    /// Maps a PortAuthorityOfficer domain entity to a PortAuthorityOfficerDTO.
    /// </summary>
    public PortAuthorityOfficerDTO ToDTO(PortAuthorityOfficer? officer)
    {
        if (officer == null) return new PortAuthorityOfficerDTO();

        return new PortAuthorityOfficerDTO(
            officer.GetPortAuthorityOfficerId().ToString() ?? string.Empty,
            officer.GetPortAuthorityOfficerName().ToString() ?? string.Empty);
    }
}