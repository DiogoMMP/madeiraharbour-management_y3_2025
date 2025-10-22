using Domain.Model.Qualification.Entities;
using Domain.Model.Vessel.Entities;

namespace DataModel.DTO;


public class VesselDto
{
	
	public string IMO { get; set; }

	public string VesselName { get; set; }
	
	public int Size { get; set; } 

	public VesselDto(string imo, string vesselName, int size)
	{
		IMO = imo;
		VesselName = vesselName;
		Size = size;
	}
	
	
}
