using Domain.Model.Qualification.Entities;

namespace Application.DTO;

/// <summary>
/// Data Transfer Object (DTO) for Qualification entity
/// </summary>
public class QualificationDto
{
	/// <summary>
	/// Unique identifier for the qualification
	/// </summary>
	public string QualificationId { get; set; } = null!;
	
	/// <summary>
	/// Name of the qualification
	/// </summary>
	public string QualificationName { get; set; } = null!;

	/// <summary>
	/// Default constructor
	/// </summary>
	public QualificationDto() { }

	/// <summary>
	/// Parameterized constructor
	/// </summary>
	/// <param name="qualificationId">
	/// Unique identifier for the qualification
	/// </param>
	/// <param name="qualificationName">
	/// Name of the qualification
	/// </param>
	public QualificationDto(string qualificationId, string qualificationName)
	{
		QualificationId = qualificationId;
		QualificationName = qualificationName;
	}

	/// <summary>
	/// Convert domain object to DTO
	/// </summary>
	/// <param name="qualification">
	/// Domain object to be converted
	/// </param>
	/// <returns>
	/// DTO representation of the domain object
	/// </returns>
	/// <exception cref="ArgumentNullException">
	/// Thrown when the input domain object is null
	/// </exception>
	public static QualificationDto ToDTO(Qualification? qualification)
	{
		if (qualification == null) throw new ArgumentNullException(nameof(qualification));

		QualificationDto qualificationDto = new QualificationDto(qualification.GetQualificationId(), qualification.GetQualificationName());

		return qualificationDto;
	}

	/// <summary>
	/// Convert a collection of domain objects to a collection of DTOs
	/// </summary>
	/// <param name="qualifications">
	/// Collection of domain objects to be converted
	/// </param>
	/// <returns>
	/// Collection of DTO representations of the domain objects
	/// </returns>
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

	/// <summary>
	/// Convert DTO to domain object
	/// </summary>
	/// <param name="qualificationDto">
	/// DTO to be converted
	/// </param>
	/// <returns>
	/// Domain object representation of the DTO
	/// </returns>
	public static Qualification ToDomain(QualificationDto qualificationDto)
	{
		Qualification qualification = new Qualification(qualificationDto.QualificationId, qualificationDto.QualificationName);

		return qualification;
	}

	/// <summary>
	/// Update an existing domain object with values from a DTO
	/// </summary>
	/// <param name="qualification">
	/// Existing domain object to be updated
	/// </param>
	/// <param name="qualificationDto">
	/// DTO containing updated values
	/// </param>
	/// <returns>
	/// Updated domain object
	/// </returns>
	public static Qualification UpdateToDomain(Qualification qualification, QualificationDto qualificationDto)
	{
		qualification.UpdateQualificationId(qualificationDto.QualificationId);

		qualification.UpdateQualificationName(qualificationDto.QualificationName);

		return qualification;

	}
}
