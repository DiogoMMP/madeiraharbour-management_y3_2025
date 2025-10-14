using Domain.Model.Qualification.Entities;

namespace Application.DTO;
public class QualificationDto
{
	public string QualificationId { get; set; } = null!;
	public string QualificationName { get; set; } = null!;

	// Parameterless constructor for serialization/deserialization
	public QualificationDto() { }

	// Constructor to initialize properties
	public QualificationDto(string qualificationId, string qualificationName)
	{
		QualificationId = qualificationId;
		QualificationName = qualificationName;
	}

	// Convert single domain object to DTO
	public static QualificationDto ToDTO(Qualification? qualification)
	{
		if (qualification == null) throw new ArgumentNullException(nameof(qualification));

		QualificationDto qualificationDto = new QualificationDto(qualification.GetQualificationId(), qualification.GetQualificationName());

		return qualificationDto;
	}

	// Convert list of domain objects to list of DTOs
	public static IEnumerable<QualificationDto> ToDTO(IEnumerable<Qualification> qualifications)
	{
		List<QualificationDto> qualificationsDto = new List<QualificationDto>();

		foreach (Qualification qualification in qualifications)
		{
			QualificationDto qualificationDto = ToDTO(qualification);

			qualificationsDto.Add(qualificationDto);
		}

		return qualificationsDto;
	}

	// Create new domain object from DTO values
	public static Qualification ToDomain(QualificationDto qualificationDto)
	{
		Qualification qualification = new Qualification(qualificationDto.QualificationId, qualificationDto.QualificationName);

		return qualification;
	}

	// Update existing domain object with DTO values
	public static Qualification UpdateToDomain(Qualification qualification, QualificationDto qualificationDto)
	{
		qualification.UpdateQualificationId(qualificationDto.QualificationId);

		qualification.UpdateQualificationName(qualificationDto.QualificationName);

		return qualification;

	}
}
