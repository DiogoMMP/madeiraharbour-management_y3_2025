using DataModel.Mapper;
using Domain.Model.Qualification.Entities;
using Domain.Repository;

namespace Application.Services;

using DataModel.DTO;


/// <summary>
/// Service class for managing qualifications
/// </summary>
public class QualificationService {

    /// <summary>
    /// Repository for accessing qualification data
    /// </summary>
    private readonly IQualificationRepository _qualificationRepository;

    /// <summary>
    /// Mapper for converting between Qualification domain and DTOs
    /// </summary>
    private readonly QualificationMapper _qualificationMapper;
    
    /// <summary>
    /// Constructor to initialize the service with a qualification repository
    /// </summary>
    /// <param name="qualificationRepository">
    /// Repository for accessing qualification data
    /// </param>
    /// <param name="qualificationMapper">
    /// Mapper for converting between Qualification domain and DTOs
    /// </param>
    public QualificationService(IQualificationRepository qualificationRepository, QualificationMapper qualificationMapper) {
        _qualificationRepository = qualificationRepository;
        _qualificationMapper = qualificationMapper;
    }


    /// <summary>
    /// Retrieve all qualifications
    /// </summary>
    /// <returns>
    /// A collection of QualificationDto representing all qualifications
    /// </returns>
    public async Task<IEnumerable<QualificationDto>> GetAll()
    {
        IEnumerable<Qualification> qualifications = await _qualificationRepository.GetQualificationsAsync();

        IEnumerable<QualificationDto> qualificationsDTO = _qualificationMapper.ToDTO(qualifications);

        return qualificationsDTO;
    }

    /// <summary>
    /// Retrieve a qualification by its name
    /// </summary>
    /// <param name="name">
    /// The name of the qualification to retrieve
    /// </param>
    /// <returns>
    /// A QualificationDto if found; otherwise, null
    /// </returns>
    public async Task<QualificationDto?> GetByName(string name)
    {
        Qualification? qualification = await _qualificationRepository.GetQualificationByNameAsync(name);

        if (qualification == null)
            return null;

        QualificationDto qualificationDTO = QualificationDto.ToDTO(qualification);

        return qualificationDTO;
    }

    /// <summary>
    /// Retrieve a qualification by its QualificationId
    /// </summary>
    /// <param name="qualificationId">
    /// The QualificationId of the qualification to retrieve
    /// </param>
    /// <returns>
    /// A QualificationDto if found; otherwise, null
    /// </returns>
    public async Task<QualificationDto?> GetByQualificationId(string qualificationId)
    {
        Qualification? qualification = await _qualificationRepository.GetQualificationByQualificationIdAsync(qualificationId);

        if (qualification == null)
            return null;

        QualificationDto qualificationDTO = QualificationDto.ToDTO(qualification);

        return qualificationDTO;
    }

    /// <summary>
    /// Create a new qualification
    /// </summary>
    /// <param name="qualificationDTO">
    /// The QualificationDto containing the details of the qualification to create
    /// </param>
    /// <returns>
    /// A tuple containing:
    /// - A boolean indicating success or failure
    /// - The created QualificationDto if successful; otherwise, null
    /// - A list of error messages if any issues occurred during creation
    /// </returns>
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


    /// <summary>
    /// Update an existing qualification
    /// </summary>
    /// <param name="qualificationId">
    /// The ID of the qualification to update
    /// </param>
    /// <param name="qualificationDTO">
    /// The QualificationDto containing the updated details
    /// </param>
    /// <param name="errorMessages">
    /// A list to collect error messages during the update process
    /// </param>
    /// <returns>
    /// A boolean indicating success or failure of the update operation
    /// </returns>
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