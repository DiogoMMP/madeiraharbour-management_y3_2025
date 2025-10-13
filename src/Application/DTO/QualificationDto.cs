using Domain.Model.Qualification.Entities;
using Npgsql.PostgresTypes;

namespace Application.DTO;
public class QualificationDto
{
	public string QualificationId { get; set; }
	public string QualificationName { get; set; }

	// Parameterless constructor for serialization/deserialization
	public QualificationDto() { }

	// Constructor to initialize properties
	public QualificationDto(string qualificationId, string qualificationName)
	{
		QualificationId = qualificationId;
		QualificationName = qualificationName;
	}

	// Convert single domain object to DTO
	public static QualificationDto ToDTO(Qualification qualification)
	{

		QualificationDto qualificationDTO = new QualificationDto(qualification.GetQualificationId(), qualification.GetQualificationName());

		return qualificationDTO;
	}

	// Convert list of domain objects to list of DTOs
	public static IEnumerable<QualificationDto> ToDTO(IEnumerable<Qualification> qualifications)
	{
		List<QualificationDto> qualificationsDTO = new List<QualificationDto>();

		foreach (Qualification qualification in qualifications)
		{
			QualificationDto qualificationDTO = ToDTO(qualification);

			qualificationsDTO.Add(qualificationDTO);
		}

		return qualificationsDTO;
	}

	// Create new domain object from DTO values
	public static Qualification ToDomain(QualificationDto qualificationDTO)
	{

		Qualification qualification = new Qualification(qualificationDTO.QualificationId, qualificationDTO.QualificationName);

		return qualification;
	}

	// Update existing domain object with DTO values
	public static Qualification UpdateToDomain(Qualification qualification, QualificationDto qualificationDTO)
	{

		qualification.UpdateQualificationId(qualificationDTO.QualificationId);

		qualification.UpdateQualificationName(qualificationDTO.QualificationName);

		return qualification;

	}
}
