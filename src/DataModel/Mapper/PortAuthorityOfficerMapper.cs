using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.PortAuthorityOfficer.Entities;
using Domain.Model.PortAuthorityOfficer.ValueObjects;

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

        var officer = _officerFactory.NewPortAuthorityOfficer(officerId);

        return officer;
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
            if (officerModel == null) continue;
            PortAuthorityOfficer officerDomain = ToDomain(officerModel)!;
            if (officerDomain != null) officersDomain.Add(officerDomain);
        }

        return officersDomain;
    }

    /// <summary>
    /// Maps a PortAuthorityOfficer domain entity to a PortAuthorityOfficerModel.
    /// </summary>
    public PortAuthorityOfficerModel ToDataModel(PortAuthorityOfficer officer)
    {
        var officerModel = new PortAuthorityOfficerModel(officer);

        return officerModel;
    }

    /// <summary>
    /// Maps a PortAuthorityOfficer domain entity to a PortAuthorityOfficerDTO.
    /// </summary>
    public PortAuthorityOfficerDTO ToDTO(PortAuthorityOfficer? officer)
    {
        // Return an empty DTO when officer is null to avoid nullable returns
        if (officer == null) return new PortAuthorityOfficerDTO();

        var officerDto = new PortAuthorityOfficerDTO(officer.PortAuthorityOfficerId?.ToString() ?? string.Empty);

        return officerDto;
    }

    /// <summary>
    /// Maps a collection of PortAuthorityOfficer domain entities to a collection of PortAuthorityOfficerDTOs.
    /// </summary>
    public IEnumerable<PortAuthorityOfficerDTO> ToDTO(IEnumerable<PortAuthorityOfficer> officers)
    {
        List<PortAuthorityOfficerDTO> officerDtos = new List<PortAuthorityOfficerDTO>();

        foreach (PortAuthorityOfficer officer in officers)
        {
            PortAuthorityOfficerDTO officerDto = ToDTO(officer);

            officerDtos.Add(officerDto);
        }

        return officerDtos;
    }

    /// <summary>
    /// Maps a PortAuthorityOfficerDTO to a PortAuthorityOfficer domain entity.
    /// </summary>
    public PortAuthorityOfficer ToDomain(PortAuthorityOfficerDTO officerDto)
    {
        var officerId = new PortAuthorityOfficerId(officerDto.PortAuthorityOfficerId);
        var officer = _officerFactory.NewPortAuthorityOfficer(officerId);
        return officer;
    }
}