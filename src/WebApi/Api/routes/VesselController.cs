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


        [HttpGet("VesselImo/{vesselImo}")]
        public async Task<ActionResult<VesselDto>> getVesselByImo([FromBody] string vesselImo)
        {
            var vessel = await _vesselService.getVesselByImoAsync(vesselImo);
            if (vessel == null)
                return NotFound();
            return Ok(vessel);
        }
        
        [HttpPost("Vessel/{vesselDto}")]
        public async Task<ActionResult<VesselDto>> addVessel([FromBody] VesselDto vesselDto)
        {
            var errorMessages = new List<string>();
            bool isSuccess = await _vesselService.createUpdAsync(vesselDto);

            if (!isSuccess)
            {
                if (errorMessages.Contains("Not found"))
                    return NotFound(new { Errors = errorMessages });
                return BadRequest(new { Errors = errorMessages });
            }

            return Ok(true);
        }
        
    }
    
    
}
