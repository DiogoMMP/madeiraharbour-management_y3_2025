using Domain.Model.Qualification.Entities;
using Domain.Model.Vessel.Entities;

namespace DataModel.DTO;

/// <summary>
/// Data Transfer Object (DTO) for Qualification entity
/// </summary>
public class VesselDto
{
	/// <summary>
	/// Unique identifier for the qualification
	/// </summary>
	public string IMO { get; set; } = null!;
	
	/// <summary>
	/// Name of the qualification
	/// </summary>
	public string VesselName { get; set; } = null!;
	
	public int Size { get; set; } = 0!;

	/// <summary>
	/// Default constructor
	/// </summary>
	public VesselDto() { }

	/// <summary>
	/// Parameterized constructor
	/// </summary>
	/// <param name="qualificationId">
	/// Unique identifier for the qualification
	/// </param>
	/// <param name="qualificationName">
	/// Name of the qualification
	/// </param>
	public VesselDto(string imo, string vesselName, int size)
	{
		IMO = imo;
		VesselName = vesselName;
		Size = size;
	}
	
	
}
