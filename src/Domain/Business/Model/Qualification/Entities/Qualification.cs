using System.ComponentModel.DataAnnotations;

namespace Domain.Model.Qualification.Entities;

public class Qualification : IQualification
{
    // For persistence only
    public long Id { get; set; }

    [Key]
    // The QualificationId value object representing the unique identifier of the qualification.
    private ValueObjects.QualificationId _qualificationId;
    public ValueObjects.QualificationId QualificationId
    {
        get { return _qualificationId; }
    }

    // The QualificationName value object representing the name of the qualification.
    private ValueObjects.QualificationName _qualificationName;
    public ValueObjects.QualificationName QualificationName
    {
        get { return _qualificationName; }
    }

    // Empty constructor for ORM tools
    private Qualification() { }

    // Constructor that initializes the Qualification object with the provided QualificationId and Name.
    public Qualification(string qualificationId, string name)
    {
        _qualificationId = new ValueObjects.QualificationId(qualificationId);
        _qualificationName = new ValueObjects.QualificationName(name);
    }

    // Method that updates the name of the qualification.
    public void UpdateQualificationName(string newName)
    {
        _qualificationName.Update(newName);
    }

    // Method that updates the ID of the qualification.
    public void UpdateQualificationId(string newId)
    {
        _qualificationId.Update(newId);
    }

    // Returns the string representation of the QualificationId.
    public string GetQualificationId()
    {
        return _qualificationId.ToString();
    }
    // Returns the string representation of the QualificationName.
    public string GetQualificationName()
    {
        return _qualificationName.ToString();
    }
        

}

