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
        
        [HttpGet("Get All Vessel Types/{vesselTypeDTO}")]
        public async Task<ActionResult<IEnumerable<VesselTypeDTO>>> GetAllVesselTLst()
        {
            var vesselTypes = await _vesselService.GetAllVtAsync();
            return Ok(vesselTypes);
        }
        

        [HttpGet("VesselImo/{vesselImo}")]
        public async Task<ActionResult<VesselDto>> GetVesselByImo([FromBody] string vesselImo)
        {
            var vessel = await _vesselService.GetVesselByImoAsync(vesselImo);
            if (vessel == null)
                return NotFound();
            return Ok(vessel);
        }
        
        [HttpPost("Vessel/{vesselDto}")]
        public async Task<ActionResult<VesselDto>> UpdVessel([FromBody] VesselDto vesselDto)
        {
            var errorMessages = new List<string>();
            bool isSuccess = await _vesselService.CreateUpdAsync(vesselDto);

            if (!isSuccess)
            {
                if (errorMessages.Contains("Not found"))
                    return NotFound(new { Errors = errorMessages });
                return BadRequest(new { Errors = errorMessages });
            }

            return Ok(true);
        }
        
        [HttpPut("Vessel/{vesselDto}")]
        public async Task<ActionResult<VesselDto>> AddVessel([FromBody] VesselDto vesselDto)
        {
            var errorMessages = new List<string>();
            bool isSuccess = await _vesselService.CreateUpdAsync(vesselDto);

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
