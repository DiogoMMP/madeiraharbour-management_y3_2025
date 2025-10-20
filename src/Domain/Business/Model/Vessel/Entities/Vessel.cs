using System.ComponentModel.DataAnnotations;
using Domain.Model.Vessel.ValueObjects;
using Domain.Model.Shared;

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

    [Key] private IMO? imo;

    public IMO? IMO
    {
        get { return imo; }
    }


    private Name? vesselName;

    public Name? VesselName
    {
        get { return vesselName; }
    }


    private Size? size;
    
    public Size? Size
    {
        get { return size; }
    }
    // Empty constructor for ORM tools
    private Vessel()
    {
    }

    public Vessel(string _imo, string _vesselName, int _size)
    {
        imo = new IMO(_imo);
        vesselName = new Name(_vesselName);
        size = new Size(_size);
    }



    public void UpdateSize(Size newSize) => size = newSize;


    public IMO GetVesselImo() => imo!;


    public Name GetVesselName() => vesselName!;

    public Size GetVesselSize() => size!;
    
}

