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

    public Vessel(string _imo, string _vesselName, double _size)
    {
        imo = new IMO(_imo);
        vesselName = new Name(_vesselName);
        size = new Size(_size);
    }

    public void UpdateVesselName(string newName)
    {
        vesselName!.Update(newName);
    }

    public void UpdateVesselImo(string newId)
    {
        imo!.Update(newId);
    }

    public void UpdateSize(Size newSize) => size = newSize;


    public string GetVesselIMO()
    {
        return imo!.ToString();
    }

    public string GetVesselName()
    {
        return VesselName!.ToString();
    }

    public string GetSize() => size?.ToString();
}

