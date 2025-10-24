using System.ComponentModel.DataAnnotations;

namespace Domain.Model.Qualification.Entities;

/// <summary>
/// Represents a Qualification entity with properties for QualificationId and QualificationName.
/// </summary>
public class Qualification
{
    /// <summary>
    /// For persistence only
    /// </summary>
    public long Id { get; set; }

    [Key]
    private ValueObjects.QualificationId _qualificationId;
    /// <summary>
    /// The QualificationId value object representing the unique identifier of the qualification.
    /// </summary>
    public ValueObjects.QualificationId QualificationId
    {
        get { return _qualificationId; }
    }


    private ValueObjects.QualificationName _qualificationName;
    /// <summary>
    /// The QualificationName value object representing the name of the qualification.
    /// </summary>
    public ValueObjects.QualificationName QualificationName
    {
        get { return _qualificationName; }
    }

    /// <summary>
    /// Empty constructor for ORM tools
    /// </summary>
    private Qualification() {
        // For ORM - initialize non-nullable fields
        _qualificationId = null!;
        _qualificationName = null!;
    }
    /// <summary>
    /// Constructor that initializes the Qualification object with the provided QualificationId and Name.
    /// </summary>
    /// <param name="qualificationId">
    /// id of the qualification
    /// </param> 
    /// <param name="name">
    /// name of the qualification
    /// </param> 
    public Qualification(string qualificationId, string name)
    {
        _qualificationId = new ValueObjects.QualificationId(qualificationId);
        _qualificationName = new ValueObjects.QualificationName(name);
    }
    
    /// <summary>
    /// Method that updates the name of the qualification.
    /// </summary>
    /// <param name="newName">
    /// the new name to set
    /// </param> 
    public void UpdateQualificationName(string newName)
    {
        _qualificationName.Update(newName);
    }

    /// <summary>
    /// Method that updates the ID of the qualification.
    /// </summary>
    /// <param name="newId">
    /// the new qualification ID to set
    /// </param>
    public void UpdateQualificationId(string newId)
    {
        _qualificationId.Update(newId);
    }

    /// <summary>
    /// Returns the string representation of the QualificationId.
    /// </summary>
    /// <returns>
    /// Returns the string representation of the QualificationId.
    /// </returns> 
    public string? GetQualificationId()
    {
        return _qualificationId.ToString();
    }
    /// <summary>
    /// Returns the string representation of the QualificationName.
    /// </summary>
    /// <returns>
    /// Returns the string representation of the QualificationName.
    /// </returns> 
    public string? GetQualificationName()
    {
        return _qualificationName.ToString();
    }
        

}
