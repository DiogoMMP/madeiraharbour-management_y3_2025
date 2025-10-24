using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Mvc;

namespace Api.routes
{
    /// <summary>
    /// Controller for managing Vessel endpoints.
    /// Handles operations such as retrieval, creation, and update of vessels.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    public class VesselController : ControllerBase
    {
        private readonly VesselService _vesselService;

        /// <summary>
        /// Initializes a new instance of the VesselController with a vessel service.
        /// </summary>
        /// <param name="vesselService">Service for vessel operations.</param>
        public VesselController(VesselService vesselService)
        {
            _vesselService = vesselService;
        }

        /// <summary>
        /// Retrieves all available vessel types.
        /// </summary>
        /// <returns>A collection of VesselTypeDTO representing all vessel types.</returns>
        [HttpGet("Get All Vessel Types Available/")]
        public async Task<ActionResult<IEnumerable<VesselTypeDTO>>> GetAll()
        {
            var vesselTypes = await _vesselService.GetAllVtAsync();
            return Ok(vesselTypes);
        }

        /// <summary>
        /// Retrieves a vessel by its IMO number.
        /// </summary>
        /// <param name="vesselImo">The IMO number of the vessel.</param>
        /// <returns>The VesselDto if found; otherwise NotFound.</returns>
        [HttpGet("Get Vessel By IMO Number/{vesselImo}")]
        public async Task<ActionResult<VesselDto>> GetVesselByImo([FromBody] string vesselImo)
        {
            var vessel = await _vesselService.GetVesselByImoAsync(vesselImo);
            if (vessel == null) return NotFound();
            return Ok(vessel);
        }

        /// <summary>
        /// Retrieves a vessel by its name.
        /// </summary>
        /// <param name="vesselName">The name of the vessel.</param>
        /// <returns>The VesselDto if found; otherwise NotFound.</returns>
        [HttpGet("Get Vessel By Name/{vesselName}")]
        public async Task<ActionResult<VesselDto>> GetVesselByName([FromBody] string vesselName)
        {
            var vessel = await _vesselService.GetVesselByNameAsync(vesselName);
            if (vessel == null) return NotFound();
            return Ok(vessel);
        }

        /// <summary>
        /// Retrieves a vessel by its name.
        /// </summary>
        /// <param name="vesselType">The name of the vessel.</param>
        /// <returns>The VesselDto if found; otherwise NotFound.</returns>
        [HttpGet("Get Vessel By Type/{vesselType}")]
        public async Task<ActionResult<VesselDto>> GetVesselByType([FromBody] string vesselType)
        {
            var vessel = await _vesselService.GetVesselByTypeAsync(vesselType);
            return Ok(vessel);
        }
        
        /// <summary>
        /// Retrieves a vessel by its operator name.
        /// </summary>
        /// <param name="vesselOperatorName">The operator name of the vessel.</param>
        /// <returns>The VesselDto if found; otherwise NotFound.</returns>
        [HttpGet("Get Vessel By Operator/{vesselOperatorName}")]
        public async Task<ActionResult<VesselDto>> GetVesselByOp([FromBody] string vesselOperatorName)
        {
            var vessel = await _vesselService.GetVesselByOpAsync(vesselOperatorName);
            if (vessel == null) return NotFound();
            return Ok(vessel);
        }

        /// <summary>
        /// Creates a new vessel.
        /// </summary>
        /// <param name="vesselDto">DTO containing the vessel data to create.</param>
        /// <returns>Created vessel or errors if creation fails.</returns>
        [HttpPost("Create_Vessel")]
        public async Task<ActionResult<VesselDto>> AddVessel([FromBody] VesselDto vesselDto)
        {
            var (isSuccess, createdVessel, errorMessages) = await _vesselService.CreateAsync(vesselDto);
            if (!isSuccess)
            {
                if (errorMessages.Contains("Not found")) return NotFound(new { Errors = errorMessages });
                return BadRequest(new { Errors = errorMessages });
            }
            if (createdVessel == null) return StatusCode(500, new { Errors = new List<string> { "Failed to create vessel." } });
            return CreatedAtAction(nameof(GetVesselByImo), new { vesselImo = createdVessel.IMO }, createdVessel);
        }

        /// <summary>
        /// Updates an existing vessel.
        /// </summary>
        /// <param name="vesselImo">IMO number of the vessel to update.</param>
        /// <param name="vesselDto">DTO containing the updated vessel information.</param>
        /// <returns>Ok if successful; otherwise NotFound or BadRequest with errors.</returns>
        [HttpPut("Update_Vessel/{vesselImo}")]
        public async Task<ActionResult> UpdVessel([FromRoute] string vesselImo, [FromBody] VesselDto vesselDto)
        {
            var errorMessages = new List<string>();
            bool isSuccess = await _vesselService.UpdAsync(vesselImo, vesselDto, errorMessages);
            if (!isSuccess)
            {
                if (errorMessages.Contains("Not found")) return NotFound(new { Errors = errorMessages });
                return BadRequest(new { Errors = errorMessages });
            }
            return Ok(true);
        }
    }
}