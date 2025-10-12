using Domain.Model.Qualification.Entities;
using Domain.Repository;

namespace Application.Services;

using Application.DTO;



public class QualificationService {

    private readonly IQualificationRepository _qualificationRepository;

    public QualificationService(IQualificationRepository qualificationRepository) {
        _qualificationRepository = qualificationRepository;
    }


    public async Task<IEnumerable<QualificationDto>> GetAll()
    {
        IEnumerable<Qualification> qualifications = await _qualificationRepository.GetQualificationsAsync();

        IEnumerable<QualificationDto> qualificationsDTO = QualificationDto.ToDTO(qualifications);

        return qualificationsDTO;
    }

    public async Task<QualificationDto?> GetById(long id)
    {
        Qualification? qualification = await _qualificationRepository.GetQualificationByIdAsync(id);

        if (qualification == null)
            return null;

        QualificationDto qualificationDTO = QualificationDto.ToDTO(qualification);

        return qualificationDTO;
    }


    public async Task<QualificationDto?> GetByName(string name)
    {
        Qualification? qualification = await _qualificationRepository.GetQualificationByNameAsync(name);

        if (qualification == null)
            return null;

        QualificationDto qualificationDTO = QualificationDto.ToDTO(qualification);

        return qualificationDTO;
    }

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

            Qualification createdQualification = await _qualificationRepository.Add(qualification);

            QualificationDto createdQualificationDTO = QualificationDto.ToDTO(createdQualification);

            return (true, createdQualificationDTO, errorMessages);
        }
        catch (Exception ex)
        {
            errorMessages.Add($"An error occurred while creating the qualification: {ex.Message}");
            return (false, null, errorMessages);
        }
    }

    // Update an existing qualification
    public async Task<(bool IsSuccess, QualificationDto? Qualification, List<string> ErrorMessages)> Update(QualificationDto qualificationDTO)
    {
        return await Update(qualificationDTO.QualificationId, qualificationDTO);
    }

    // Update allowing change of both QualificationName and QualificationId.
    // currentQualificationId is the business id that identifies the record to update.
    public async Task<(bool IsSuccess, QualificationDto? Qualification, List<string> ErrorMessages)> Update(string currentQualificationId, QualificationDto qualificationDTO)
    {
        var errorMessages = new List<string>();
        try
        {
            // Load existing entity by the provided current business QualificationId
            Qualification? existing = await _qualificationRepository.GetQualificationByQualificationIdAsync(currentQualificationId);

            if (existing == null)
            {
                errorMessages.Add("Qualification not found.");
                return (false, null, errorMessages);
            }

            // Check duplicate name: another record with same name but different DB Id
            Qualification? nameOwner = await _qualificationRepository.GetQualificationByNameAsync(qualificationDTO.QualificationName);
            if (nameOwner != null && nameOwner.Id != existing.Id)
            {
                errorMessages.Add($"A qualification with the name '{qualificationDTO.QualificationName}' already exists.");
            }

            // Check duplicate QualificationId: if client provided a different QualificationId to change to
            if (!string.Equals(existing.GetQualificationId(), qualificationDTO.QualificationId, StringComparison.Ordinal))
            {
                Qualification? idOwner = await _qualificationRepository.GetQualificationByQualificationIdAsync(qualificationDTO.QualificationId);
                if (idOwner != null && idOwner.Id != existing.Id)
                {
                    errorMessages.Add($"A qualification with the QualificationId '{qualificationDTO.QualificationId}' already exists.");
                }
            }

            if (errorMessages.Any())
                return (false, null, errorMessages);

            // Update the existing domain object with DTO values
            Qualification updatedDomain = QualificationDto.UpdateToDomain(existing, qualificationDTO);

            Qualification? updatedQualification = await _qualificationRepository.Update(updatedDomain, errorMessages);

            if (updatedQualification == null)
                return (false, null, errorMessages);

            QualificationDto updatedQualificationDTO = QualificationDto.ToDTO(updatedQualification);

            return (true, updatedQualificationDTO, errorMessages);
        }
        catch (Exception ex)
        {
            errorMessages.Add($"An error occurred while updating the qualification: {ex.Message}");
            return (false, null, errorMessages);
        }
    }


}