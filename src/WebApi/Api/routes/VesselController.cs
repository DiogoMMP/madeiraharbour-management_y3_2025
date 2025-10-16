using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Mvc;


namespace Api.routes
{

    [Route("api/[controller]")]
    [ApiController]
    public class VesselController : ControllerBase
    {

        private readonly VesselService _vesselService;


        public VesselController(VesselService vesselService)
        {
            _vesselService = vesselService;
        }


        [HttpGet("VesselDto/{vesselDto}")]
        public async Task<ActionResult<VesselDto>> getVesselByImo(string vesselImo)
        {
            var vessel = await _vesselService.getVesselByImoAsync(vesselImo);
            if (vessel == null)
                return NotFound();
            return Ok(vessel);
        }
        
        [HttpPost("VesselDto/{vesselDto}")]
        public async Task<ActionResult<VesselDto>> addVessel(VesselDto vesselDto)
        {
            var vessel = await _vesselService.createUpdAsync(vesselDto);
            if (vessel == null)
                return NotFound();
            return Ok(vessel);
        }
        
    }
    
    
}
