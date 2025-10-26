namespace DataModel.Model;

using System.Collections.Generic;
using System.Linq;
using Domain.Model.VesselVisitNotification.Entities;

/// <summary>
/// Persistence model for a crew manifest.
/// </summary>
public class CrewManifestModel
{
    /// <summary>
    /// Primary key for the CrewManifest (DB id)
    /// </summary>
    public long Id { get; set; }

    /// <summary>
    /// List of crew members in the manifest.
    /// </summary>
    public List<CrewMemberModel> CrewMembers { get; set; } = new List<CrewMemberModel>();

    /// <summary>
    /// Foreign key to the owning VesselVisitNotificationModel (dependent side of one-to-one)
    /// </summary>
    public long VesselVisitNotificationId { get; set; }

    /// <summary>
    /// Navigation back to owning VesselVisitNotification (optional)
    /// </summary>
    public VesselVisitNotificationModel? VesselVisitNotification { get; set; }

    /// <summary>
    /// Constructor for CrewManifestModel for ORM.
    /// </summary>
    protected CrewManifestModel() { }

    /// <summary>
    /// Constructs a CrewManifestModel from a CrewManifest domain entity.
    /// </summary>
    /// <param name="domain">
    /// The CrewManifest domain entity to construct the model from.
    /// </param>
    public CrewManifestModel(CrewManifest domain)
    {
        var members = domain.GetAllCrewMembers();
        CrewMembers = members.Select(m => new CrewMemberModel(m)).ToList();
    }
}
