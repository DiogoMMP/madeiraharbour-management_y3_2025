using System.ComponentModel.DataAnnotations;
using Domain.Model.Vessel.ValueObjects;

namespace Domain.Model.Vessel.Entities;

/// <summary>
/// Represents a Qualification entity with properties for QualificationId and VesselName.
/// </summary>
public class Vessel
{
    /// <summary>
    /// For persistence only
    /// </summary>
    public long Id { get; set; }

    [Key]
    private ValueObjects.IMO? imo;
    /// <summary>
    /// The IMO value object representing the unique identifier of the vessel.
    /// </summary>
    public ValueObjects.IMO? IMO
    {
        get { return imo; }
    }


    private ValueObjects.VesselName? vesselName;
    /// <summary>
    /// The QualificationName value object representing the name of the qualification.
    /// </summary>
    public ValueObjects.VesselName? VesselName
    {
        get { return vesselName; }
    }

    // Empty constructor for ORM tools
    private Vessel() { }
    /// <summary>
    /// Constructor that initializes the Qualification object with the provided QualificationId and Name.
    /// </summary>
    /// <param name="qualificationId">
    /// id of the qualification
    /// </param> 
    /// <param name="name">
    /// name of the qualification
    /// </param> 
    public Vessel(string _imo, string _vesselName)
    {
        imo = new ValueObjects.IMO(_imo);  
        vesselName = new ValueObjects.VesselName(_vesselName);
    }
    
    /// <summary>
    /// Method that updates the name of the qualification.
    /// </summary>
    /// <param name="newName">
    /// the new name to set
    /// </param> 
    public void UpdateVesselName(string newName)
    {
        vesselName!.Update(newName);
    }

    /// <summary>
    /// Method that updates the ID of the qualification.
    /// </summary>
    /// <param name="newId">
    /// the new qualification ID to set
    /// </param>
    public void UpdateVesselImo(string newId)
    {
        imo!.Update(newId);
    }

    /// <summary>
    /// Returns the string representation of the QualificationId.
    /// </summary>
    /// <returns>
    /// Returns the string representation of the QualificationId.
    /// </returns> 
    public string GetVesselIMO()
    {
        return imo!.ToString();
    }
    /// <summary>
    /// Returns the string representation of the QualificationName.
    /// </summary>
    /// <returns>
    /// Returns the string representation of the QualificationName.
    /// </returns> 
    public string GetVesselName()
    {
        return VesselName!.ToString();
    }
        

}
