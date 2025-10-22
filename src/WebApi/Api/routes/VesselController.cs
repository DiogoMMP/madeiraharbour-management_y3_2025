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

        [HttpGet("Get All Vessel Types Available/")]
        public async Task<ActionResult<IEnumerable<VesselTypeDTO>>> GetAll()
        {
            var vesselTypes = await _vesselService.GetAllVtAsync();
            return Ok(vesselTypes);
        }

        [HttpGet("Get Vessel By IMO Number/{vesselImo}")]
        public async Task<ActionResult<VesselDto>> GetVesselByImo([FromBody] string vesselImo)
        {
            var vessel = await _vesselService.GetVesselByImoAsync(vesselImo);
            if (vessel == null)
                return NotFound();
            return Ok(vessel);
        }

        [HttpGet("Get Vessel By Name/{vesselName}")]
        public async Task<ActionResult<VesselDto>> GetVesselByName([FromBody] string vesselName)
        {
            var vessel = await _vesselService.GetVesselByNameAsync(vesselName);
            if (vessel == null)
                return NotFound();
            return Ok(vessel);
        }

        [HttpGet("Get Vessel By Operator/{vesselOperatorName}")]
        public async Task<ActionResult<VesselDto>> GetVesselByOp([FromBody] string vesselOperatorName)
        {
            var vessel = await _vesselService.GetVesselByOpAsync(vesselOperatorName);
            if (vessel == null)
                return NotFound();
            return Ok(vessel);
        }


        // ---------- CREATE ----------
        [HttpPost("Create_Vessel")]
        public async Task<ActionResult<VesselDto>> AddVessel([FromBody] VesselDto vesselDto)
        {
            var (isSuccess, createdVessel, errorMessages) = await _vesselService.CreateAsync(vesselDto);

            if (!isSuccess)
            {
                if (errorMessages.Contains("Not found"))
                    return NotFound(new { Errors = errorMessages });

                return BadRequest(new { Errors = errorMessages });
            }

            if (createdVessel == null)
                return StatusCode(500, new { Errors = new List<string> { "Failed to create vessel." } });

            return CreatedAtAction(nameof(GetVesselByImo), new { vesselImo = createdVessel.IMO }, createdVessel);
        }

        // ---------- UPDATE ----------
        [HttpPut("Update_Vessel/{vesselImo}")]
        public async Task<ActionResult> UpdVessel([FromRoute] string vesselImo, [FromBody] VesselDto vesselDto)
        {
            var errorMessages = new List<string>();

            bool isSuccess = await _vesselService.UpdAsync(vesselImo, vesselDto, errorMessages);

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
