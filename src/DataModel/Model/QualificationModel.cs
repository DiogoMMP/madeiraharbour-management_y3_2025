using Domain.Model.Qualification.Entities;

namespace DataModel.Model;

/// <summary>
/// Data model representing a qualification.
/// </summary>
public class QualificationDataModel
{
    /// <summary>
    /// Unique identifier for the qualification record. (Database primary key)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// Unique identifier for the qualification.
    /// </summary>
    public string QualificationId { get; set; } = null!;
    
    /// <summary>
    /// Name of the qualification.
    /// </summary>
    public string QualificationName { get; set; } = null!;

    
    /// <summary>
    /// Default constructor for ORM tools.
    /// </summary>
    public QualificationDataModel() { }
    
    /// <summary>
    /// Constructor to create a QualificationDataModel from a Qualification domain entity.
    /// </summary>
    /// <param name="qualification">
    /// The Qualification domain entity to be converted.
    /// </param> 
    public QualificationDataModel(Qualification qualification)
    {
        if (qualification == null) throw new ArgumentNullException(nameof(qualification));

        Id = qualification.Id;
        var qid = qualification.GetQualificationId();
        var qname = qualification.GetQualificationName();
        QualificationId = qid ?? string.Empty;
        QualificationName = qname ?? string.Empty;
    }
}
