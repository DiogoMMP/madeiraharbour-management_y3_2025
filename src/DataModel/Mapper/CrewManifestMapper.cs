namespace DataModel.Mapper;

using System;
using System.Collections.Generic;
using System.Linq;
using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.VesselVisitNotification.ValueObjects;

public class CrewManifestMapper
{
    private readonly ICrewManifestFactory _crewManifestFactory;
    private readonly CrewMemberMapper _crewMemberMapper;

    public CrewManifestMapper(ICrewManifestFactory crewManifestFactory, CrewMemberMapper crewMemberMapper)
    {
        _crewManifestFactory = crewManifestFactory ?? throw new ArgumentNullException(nameof(crewManifestFactory));
        _crewMemberMapper = crewMemberMapper ?? throw new ArgumentNullException(nameof(crewMemberMapper));
    }

    /// <summary>
    /// Convert CrewManifestModel to domain CrewManifest (requires VVN id).
    /// </summary>
    public CrewManifest ToDomain(CrewManifestModel? model, VesselVisitNotificationId vvnId)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));
        if (vvnId == null) throw new ArgumentNullException(nameof(vvnId));

        var crewMembers = _crewMemberMapper.ToDomainList(model.CrewMembers ?? Enumerable.Empty<CrewMemberModel>());
        return _crewManifestFactory.NewCrewManifest(vvnId, crewMembers);
    }

    /// <summary>
    /// Convert collection of CrewManifestModel to domain (same vvn id applies).
    /// </summary>
    public IEnumerable<CrewManifest> ToDomain(IEnumerable<CrewManifestModel> models, VesselVisitNotificationId vvnId)
    {
        if (models == null) throw new ArgumentNullException(nameof(models));
        return models.Select(m => ToDomain(m, vvnId)).ToList();
    }

    /// <summary>
    /// Convert CrewManifestDTO to domain CrewManifest (requires VVN id).
    /// </summary>
    public CrewManifest ToDomain(CrewManifestDTO dto, VesselVisitNotificationId vvnId)
    {
        if (dto == null) throw new ArgumentNullException(nameof(dto));
        if (vvnId == null) throw new ArgumentNullException(nameof(vvnId));

        var crewMembers = (dto.CrewMembers ?? Enumerable.Empty<CrewMemberDTO>()).Select(d => _crewMemberMapper.ToDomain(d)).ToList();
        return _crewManifestFactory.NewCrewManifest(vvnId, crewMembers);
    }

    /// <summary>
    /// Convert domain CrewManifest to CrewManifestModel.
    /// </summary>
    public CrewManifestModel ToDataModel(CrewManifest domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));
        return new CrewManifestModel(domain);
    }

    /// <summary>
    /// Update an existing CrewManifestModel with values from domain CrewManifest.
    /// </summary>
    public bool UpdateDataModel(CrewManifestModel model, CrewManifest domain)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));
        if (domain == null) throw new ArgumentNullException(nameof(domain));

        model.CrewMembers = domain.GetAllCrewMembers().Select(cm => _crewMemberMapper.ToDataModel(cm)).ToList();
        return true;
    }

    /// <summary>
    /// Convert domain CrewManifest to DTO.
    /// </summary>
    public CrewManifestDTO ToDto(CrewManifest domain)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));
        var crewDtos = domain.GetAllCrewMembers().Select(cm => _crewMemberMapper.ToDto(cm)).ToList();
        return new CrewManifestDTO(crewDtos);
    }

    /// <summary>
    /// Convert collection of domain CrewManifest to DTOs.
    /// </summary>
    public IEnumerable<CrewManifestDTO> ToDto(IEnumerable<CrewManifest> domains)
    {
        if (domains == null) throw new ArgumentNullException(nameof(domains));
        return domains.Select(d => ToDto(d)).ToList();
    }

    /// <summary>
    /// Update an existing CrewManifest domain object using a DTO (replaces crew members).
    /// </summary>
    public CrewManifest UpdateToDomain(CrewManifest domain, CrewManifestDTO dto, VesselVisitNotificationId vvnId)
    {
        if (domain == null) throw new ArgumentNullException(nameof(domain));
        if (dto == null) throw new ArgumentNullException(nameof(dto));
        if (vvnId == null) throw new ArgumentNullException(nameof(vvnId));

        // Remove existing members
        var existing = domain.GetAllCrewMembers();
        foreach (var m in existing)
        {
            domain.RemoveCrewMember(m);
        }

        // Add new members from DTO
        var newMembers = (dto.CrewMembers ?? Enumerable.Empty<CrewMemberDTO>()).Select(d => _crewMemberMapper.ToDomain(d)).ToList();
        foreach (var m in newMembers)
        {
            domain.AddCrewMember(m);
        }

        return domain;
    }
}