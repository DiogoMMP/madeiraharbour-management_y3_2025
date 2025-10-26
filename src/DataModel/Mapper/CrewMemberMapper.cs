using DataModel.DTO;
using DataModel.Model;
using Domain.Factories;
using Domain.Model.VesselVisitNotification.Entities;
using Domain.Model.Shared;

namespace DataModel.Mapper;

/// <summary>
/// Mapper for CrewMember objects (domain - data model - DTO).
/// Mirrors the style of VesselTypeMapper.
/// </summary>
public class CrewMemberMapper
{
    private readonly ICrewMemberFactory _crewMemberFactory;

    public CrewMemberMapper(ICrewMemberFactory crewMemberFactory)
    {
        _crewMemberFactory = crewMemberFactory;
    }

    /// <summary>
    /// Converts a CrewMemberModel to a CrewMember domain entity.
    /// </summary>
    public CrewMember ToDomain(CrewMemberModel model)
    {
        if (model == null) throw new ArgumentNullException(nameof(model));

        // CitizenId
        if (!CitizenId.TryCreate(model.CitizenId, out var citizenId))
            throw new ArgumentException($"Invalid citizen id '{model.CitizenId}'");

        // Nationality
        if (!Nationality.TryCreate(model.NationalityCode, model.NationalityName, out var nationality))
            throw new ArgumentException($"Invalid nationality '{model.NationalityCode}'");

        // Name
        var name = new Name(model.Name);
        if (name.Value == null)
            throw new ArgumentException($"Invalid name '{model.Name}'");

        return _crewMemberFactory.NewCrewMember(citizenId!, nationality!, name);
    }

    /// <summary>
    /// Converts a CrewMemberDTO to a CrewMember domain entity.
    /// </summary>
    public CrewMember ToDomain(CrewMemberDTO dto)
    {
        if (dto == null) throw new ArgumentNullException(nameof(dto));

        if (!CitizenId.TryCreate(dto.CitizenId, out var citizenId))
            throw new ArgumentException($"Invalid citizen id '{dto.CitizenId}'");

        if (!Nationality.TryCreate(dto.NationalityCode, dto.NationalityName, out var nationality))
            throw new ArgumentException($"Invalid nationality '{dto.NationalityCode}'");

        var name = new Name(dto.Name);
        if (name.Value == null)
            throw new ArgumentException($"Invalid name '{dto.Name}'");

        return _crewMemberFactory.NewCrewMember(citizenId!, nationality!, name);
    }

    /// <summary>
    /// Updates an existing CrewMember domain entity from a DTO.
    /// (CrewMember exposes settable properties so we update them directly.)
    /// </summary>
    public CrewMember UpdateToDomain(CrewMember member, CrewMemberDTO dto)
    {
        if (member == null) throw new ArgumentNullException(nameof(member));
        if (dto == null) throw new ArgumentNullException(nameof(dto));

        if (!CitizenId.TryCreate(dto.CitizenId, out var citizenId))
            throw new ArgumentException($"Invalid citizen id '{dto.CitizenId}'");

        if (!Nationality.TryCreate(dto.NationalityCode, dto.NationalityName, out var nationality))
            throw new ArgumentException($"Invalid nationality '{dto.NationalityCode}'");

        var name = new Name(dto.Name);
        if (name.Value == null)
            throw new ArgumentException($"Invalid name '{dto.Name}'");

        member.CitizenId = citizenId!;
        member.Nationality = nationality!;
        member.Name = name;

        return member;
    }

    /// <summary>
    /// Converts a collection of CrewMemberModel to a list of CrewMember domain entities.
    /// </summary>
    public List<CrewMember> ToDomainList(IEnumerable<CrewMemberModel?> models)
    {
        if (models == null) throw new ArgumentNullException(nameof(models));
        
        List<CrewMember> crewMembers = new List<CrewMember>();
        foreach (var model in models)
        {
            if (model != null)
            {
                CrewMember member = ToDomain(model);
                crewMembers.Add(member);
            }
        }
        return crewMembers;
    }

    /// <summary>
    /// Converts a CrewMember domain entity to a CrewMemberModel or returns null if input is null.
    /// </summary>
    public CrewMemberModel? ToDataModelNull(CrewMember? member)
    {
        if (member == null) return null;
        return new CrewMemberModel(member);
    }

    /// <summary>
    /// Converts a CrewMember domain entity to a CrewMemberModel.
    /// </summary>
    public CrewMemberModel ToDataModel(CrewMember member)
    {
        if (member == null) throw new ArgumentNullException(nameof(member));
        return new CrewMemberModel(member);
    }

    /// <summary>
    /// Converts a CrewMember domain entity to a DTO.
    /// </summary>
    public CrewMemberDTO ToDto(CrewMember member)
    {
        if (member == null) throw new ArgumentNullException(nameof(member));

        return new CrewMemberDTO(
            member.GetCitizenId().ToString(),
            member.GetNationality().Code,
            member.GetNationality().Name ?? string.Empty,
            member.GetName().ToString() ?? string.Empty
        );
    }

    /// <summary>
    /// Converts a collection of CrewMember domain entities to a list of DTOs.
    /// </summary>
    public List<CrewMemberDTO> ToDtoList(IEnumerable<CrewMember?> members)
    {
        if (members == null) throw new ArgumentNullException(nameof(members));
        return members.Where(m => m != null).Select(m => ToDto(m!)).ToList();
    }

    /// <summary>
    /// Updates an existing CrewMemberModel with values from another CrewMemberModel.
    /// </summary>
    public CrewMemberModel UpdateDataModel(CrewMemberModel target, CrewMemberModel source)
    {
        if (target == null) throw new ArgumentNullException(nameof(target));
        if (source == null) throw new ArgumentNullException(nameof(source));

        target.CitizenId = source.CitizenId;
        target.NationalityCode = source.NationalityCode;
        target.NationalityName = source.NationalityName;
        target.Name = source.Name;

        return target;
    }
}