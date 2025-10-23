namespace DataModel.Mapper;

using System;
using System.Collections.Generic;
using System.Linq;
using DTO;
using Model;
using Domain.Factories;
using Domain.Model.Qualification.Entities;



/// <summary>
/// Mapper class for converting between QualificationDataModel and Qualification domain entity.
/// </summary>
public class QualificationMapper
{
    private readonly IQualificationFactory _qualificationFactory;

    /// <summary>
    /// Constructor injection of the QualificationFactory.
    /// </summary>
    /// <param name="qualificationFactory">
    /// The factory used to create Qualification domain entities.
    /// </param>
    public QualificationMapper(IQualificationFactory qualificationFactory)
    {
        _qualificationFactory = qualificationFactory;
    }

    /// <summary>
    /// Maps a QualificationDataModel to a Qualification domain entity.
    /// Returns null if the data model contains invalid values (for example invalid name) so callers can handle missing/invalid records.
    /// </summary>
    /// <param name="qualDm">
    /// QualificationDataModel to be made into a domain entity.
    /// </param> 
    /// <returns>
    /// The resulting Qualification domain entity, or null when mapping failed due to invalid data.
    /// </returns> 
    public Qualification? ToDomain(QualificationDataModel qualDm)
    {

        // Defensive sanity checks to avoid passing null/empty strings to the factory
        var id = qualDm.QualificationId;
        var name = qualDm.QualificationName;
        if (string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(name))
        {
            Console.WriteLine($"QualificationMapper.ToDomain: missing id or name for QualificationDataModel (Id={qualDm.Id}). Skipping.");
            return null;
        }

        try
        {
            Qualification qualDomain = _qualificationFactory.NewQualification(id, name);

            qualDomain.Id = qualDm.Id;

            return qualDomain;
        }
        catch (ArgumentException ex)
        {
            // Log and return null so the caller can decide how to handle invalid records
            Console.WriteLine($"QualificationMapper.ToDomain: invalid data for QualificationDataModel (Id={qualDm.Id}): {ex.Message}");
            return null;
        }
    }

    /// <summary>
    /// Maps a collection of QualificationDataModel to a collection of Qualification domain entities.
    /// Invalid items are skipped and a message is written to the console for visibility.
    /// </summary>
    /// <param name="qualsDataModel">
    /// Collection of QualificationDataModel to be made into domain entities.
    /// </param> 
    /// <returns>
    /// The resulting collection of Qualification domain entities.
    /// </returns> 
    public IEnumerable<Qualification> ToDomain(IEnumerable<QualificationDataModel> qualsDataModel)
    {

        List<Qualification> qualsDomain = new List<Qualification>();

        foreach (QualificationDataModel qualDataModel in qualsDataModel)
        {
            Qualification? qualDomain = ToDomain(qualDataModel);

            if (qualDomain != null)
            {
                qualsDomain.Add(qualDomain);
            }
            else
            {
                // Optionally collect metrics or more advanced logging here
                Console.WriteLine($"QualificationMapper.ToDomain: skipped invalid QualificationDataModel with Id={qualDataModel.Id}");
            }
        }

        return qualsDomain.AsEnumerable();
    }

    /// <summary>
    /// Maps a Qualification domain entity to a QualificationDataModel.
    /// </summary>
    /// <param name="qual">
    /// Qualification domain entity to be made into a data model.
    /// </param> 
    /// <returns>
    /// The resulting QualificationDataModel.
    /// </returns> 
    public QualificationDataModel ToDataModel(Qualification qual)
    {
        QualificationDataModel qualDataModel = new QualificationDataModel(qual);

        return qualDataModel;
    }

    /// <summary>
    /// Updates an existing QualificationDataModel with data from a Qualification domain entity.
    /// </summary>
    /// <param name="qualificationDataModel">
    /// The existing QualificationDataModel to be updated.
    /// </param> 
    /// <param name="qualificationDomain">
    /// The Qualification domain entity providing the updated data.
    /// </param> 
    /// <returns>
    /// True if the update was successful, otherwise false.
    /// </returns> 
    public bool UpdateDataModel(QualificationDataModel qualificationDataModel, Qualification qualificationDomain)
    {
        if (qualificationDataModel == null) throw new ArgumentNullException(nameof(qualificationDataModel));
        if (qualificationDomain == null) throw new ArgumentNullException(nameof(qualificationDomain));

        qualificationDataModel.QualificationName = qualificationDomain.GetQualificationName() ?? string.Empty;
        qualificationDataModel.QualificationId = qualificationDomain.GetQualificationId() ?? string.Empty;
        return true;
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
    public IEnumerable<QualificationDto> ToDTO(IEnumerable<Qualification> qualifications)
    {
        List<QualificationDto> qualificationsDto = new List<QualificationDto>();

        foreach (Qualification qualification in qualifications)
        {
            QualificationDto qualificationDto = QualificationDto.ToDTO(qualification);

            qualificationsDto.Add(qualificationDto);
        }

        return qualificationsDto;
    }

}