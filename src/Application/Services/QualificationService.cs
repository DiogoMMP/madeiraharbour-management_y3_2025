using Domain.Model.Qualification.Entities;
using Domain.Repository;

namespace Application.Services;

using Application.DTO;



public class QualificationService {

    private readonly IQualificationRepository _qualificationRepository;

    public QualificationService(IQualificationRepository qualificationRepository) {
        _qualificationRepository = qualificationRepository;
    }


    // Retrieve all qualifications
    public async Task<IEnumerable<QualificationDto>> GetAll()
    {
        IEnumerable<Qualification> qualifications = await _qualificationRepository.GetQualificationsAsync();

        IEnumerable<QualificationDto> qualificationsDTO = QualificationDto.ToDTO(qualifications);

        return qualificationsDTO;
    }

    // Retrieve a qualification by its name
    public async Task<QualificationDto?> GetByName(string name)
    {
        Qualification? qualification = await _qualificationRepository.GetQualificationByNameAsync(name);

        if (qualification == null)
            return null;

        QualificationDto qualificationDTO = QualificationDto.ToDTO(qualification);

        return qualificationDTO;
    }

    // Retrieve a qualification by its QualificationId
    public async Task<QualificationDto?> GetByQualificationId(string qualificationId)
    {
        Qualification? qualification = await _qualificationRepository.GetQualificationByQualificationIdAsync(qualificationId);

        if (qualification == null)
            return null;

        QualificationDto qualificationDTO = QualificationDto.ToDTO(qualification);

        return qualificationDTO;
    }

    // Create a new qualification
    public async Task<(bool IsSuccess, QualificationDto? Qualification, List<string> ErrorMessages)> Create(QualificationDto qualificationDTO)
    {
        var errorMessages = new List<string>();

        if (await _qualificationRepository.QualificationExistsName(qualificationDTO.QualificationName))
        {
            errorMessages.Add($"A qualification with the name '{qualificationDTO.QualificationName}' already exists.");
        }

        if (await _qualificationRepository.QualificationExistsId(qualificationDTO.QualificationId))
        {
            errorMessages.Add($"A qualification with the QualificationId '{qualificationDTO.QualificationId}' already exists.");
        }

        if (errorMessages.Any())
        {
            return (false, null, errorMessages);
        }

        try
        {
            Qualification qualification = QualificationDto.ToDomain(qualificationDTO);

            Qualification? createdQualification = await _qualificationRepository.Add(qualification);
            QualificationDto? createdQualificationDTO = createdQualification != null ? QualificationDto.ToDTO(createdQualification) : null;

            return (true, createdQualificationDTO, errorMessages);
        }
        catch (Exception ex)
        {
            errorMessages.Add($"An error occurred while creating the qualification: {ex.Message}");
            return (false, null, errorMessages);
        }
    }

    // Update Qualification
    public async Task<bool> Update(string qualificationId, QualificationDto qualificationDTO, List<string> errorMessages)
    {
        // Find the existing qualification by id
        Qualification? existing = await _qualificationRepository.GetQualificationByQualificationIdAsync(qualificationId);
        if (existing == null)
        {
            errorMessages.Add("Not found");
            return false;
        }

        // Check for duplicate QualificationName (other than the current record)
        Qualification? nameOwner = await _qualificationRepository.GetQualificationByNameAsync(qualificationDTO.QualificationName);
        if (nameOwner != null && nameOwner.QualificationId != null && nameOwner.QualificationId.ToString() != qualificationId)
        {
            errorMessages.Add($"A qualification with the name '{qualificationDTO.QualificationName}' already exists.");
            return false;
        }

        // Check for duplicate QualificationId (other than the current record)
        if (qualificationDTO.QualificationId != qualificationId)
        {
            Qualification? idOwner = await _qualificationRepository.GetQualificationByQualificationIdAsync(qualificationDTO.QualificationId);
            if (idOwner != null && idOwner.QualificationId != null && idOwner.QualificationId.ToString() != qualificationId)
            {
                errorMessages.Add($"A qualification with the QualificationId '{qualificationDTO.QualificationId}' already exists.");
                return false;
            }
        }

        // Update the domain object with DTO values
        Qualification updatedDomain = QualificationDto.UpdateToDomain(existing, qualificationDTO);
        Qualification? updatedQualification = await _qualificationRepository.Update(qualificationId, updatedDomain, errorMessages);
        if (updatedQualification == null)
            return false;
        return true;
    }

}