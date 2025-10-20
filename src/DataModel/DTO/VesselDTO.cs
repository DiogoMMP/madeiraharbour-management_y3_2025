using Domain.Model.Qualification.Entities;
using Domain.Model.Vessel.Entities;

namespace DataModel.DTO;


public class VesselDto
{
	
	public string IMO { get; set; } = null!;

	public string VesselName { get; set; } = null!;
	
	public int Size { get; set; } = 0!;

	public VesselDto(string imo, string vesselName, int size)
	{
		IMO = imo;
		VesselName = vesselName;
		Size = size;
	}
	
	
}
