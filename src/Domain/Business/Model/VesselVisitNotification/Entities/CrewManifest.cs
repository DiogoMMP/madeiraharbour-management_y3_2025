using System.ComponentModel.DataAnnotations;
using Domain.Model.VesselVisitNotification.ValueObjects;

namespace Domain.Model.VesselVisitNotification.Entities;

/// <summary>
/// Represents a Crew Manifest entity.
/// </summary>
public class CrewManifest
{
    /// <summary>
    /// The unique identifier for the ORM.
    /// Public with private setter so ORM can map it.
    /// </summary>
    public long Id { get; private set; }
    
    /// <summary>
    /// The total number of crew members on the vessel.
    /// </summary>
    public TotalCrewMembers TotalCrew { get; private set; }
    
    /// <summary>
    /// The Vessel Visit Notification Id associated with this Crew Manifest.
    /// </summary>
    [Key]
    public VesselVisitNotificationId CrewManifestId { get; private set; } 
    
    /// <summary>
    /// The list of crew members on the vessel (internal mutable list).
    /// </summary>
    private List<CrewMember> CrewMembers { get; set; }
    
    /// <summary>
    /// Private constructor for ORM.
    /// </summary>
    private CrewManifest()
    {
        // For ORM - initialize non-nullable properties to satisfy nullable analysis
        CrewMembers = new List<CrewMember>();
        CrewManifestId = null!;
        TotalCrew = new TotalCrewMembers(0);
    }

  
    /// <summary>
    /// Constructor for CrewManifest.
    /// </summary>
    /// <param name="crewMembers">
    /// The list of crew members on the vessel.
    /// </param>
    /// <param name="vesselVisitNotificationId">
    /// The Vessel Visit Notification Id associated with the Crew Manifest.
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown when crewMembers or vesselVisitNotificationId is null.
    /// </exception>
    public CrewManifest(List<CrewMember> crewMembers, VesselVisitNotificationId vesselVisitNotificationId )
    {
        if (crewMembers == null) throw new ArgumentNullException(nameof(crewMembers));
        if (vesselVisitNotificationId == null) throw new ArgumentNullException(nameof(vesselVisitNotificationId));

        CrewMembers = new List<CrewMember>(crewMembers);
        CrewManifestId = vesselVisitNotificationId;
        TotalCrew = new TotalCrewMembers(CrewMembers.Count);
    }
    
    
    /// <summary>
    /// Get the list of crew members as a read-only list to prevent external mutation.
    /// </summary>
    /// <returns>
    /// The list of crew members.
    /// </returns>
    public IReadOnlyList<CrewMember> GetCrewMembers() => CrewMembers.AsReadOnly();
    
    /// <summary>
    /// Get the total number of crew members.
    /// </summary>
    /// <returns>
    /// The total number of crew members.
    /// </returns>
    public TotalCrewMembers GetTotalCrewMembers() => TotalCrew;
    
    /// <summary>
    /// Get the VesselVisitNotificationId associated with this Crew Manifest.
    /// </summary>
    /// <returns>
    /// The VesselVisitNotificationId.
    /// </returns>
    public VesselVisitNotificationId GetVesselVisitNotificationId()
    {
        return CrewManifestId;
    }
    
    /// <summary>
    /// Add a crew member to the crew manifest.
    /// </summary>
    /// <param name="crewMember">
    /// The crew member to add.
    /// </param>
    public void AddCrewMember(CrewMember crewMember)
    {
        if (crewMember == null) throw new ArgumentNullException(nameof(crewMember));

        CrewMembers.Add(crewMember);
        TotalCrew = TotalCrew.Increment();
    }
    
    /// <summary>
    /// Remove a crew member from the crew manifest.
    /// </summary>
    /// <param name="crewMember">
    /// The crew member to remove.
    /// </param>
    public void RemoveCrewMember(CrewMember crewMember) 
    {
        if (crewMember == null) throw new ArgumentNullException(nameof(crewMember));

        var removed = CrewMembers.Remove(crewMember);
        if (removed)
            TotalCrew = TotalCrew.Decrement();
    }
    
    /// <summary>
    /// Get all crew members.
    /// </summary>
    /// <returns>
    /// The list of all crew members.
    /// </returns>
    public List<CrewMember> GetAllCrewMembers()
    {
        return new List<CrewMember>(CrewMembers);
    }
    

}