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
	public VesselDto(string imo, string vesselName)
	{
		IMO = imo;
		VesselName = vesselName;
	}

	/// <summary>
	/// Convert domain object to DTO
	/// </summary>
	/// <param name="qualification">
	/// Domain object to be converted
	/// </param>
	/// <returns>
	/// DTO representation of the domain object
	/// </returns>
	/// <exception cref="ArgumentNullException">
	/// Thrown when the input domain object is null
	/// </exception>
	public static VesselDto ToDTO(Vessel? vessel)
	{
		if (vessel == null) throw new ArgumentNullException(nameof(vessel));

		VesselDto vesselDto = new VesselDto(vessel.GetVesselIMO(), vessel.GetVesselName());

		return vesselDto;
	}
	
	public static Vessel ToDomain(VesselDto vesselDto)
	{
		Vessel vessel = new Vessel(vesselDto.IMO, vesselDto.VesselName);

		return vessel;
	}
	
}
