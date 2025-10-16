using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Mvc;


namespace Api.routes
{
    /// <summary>
    /// Controller for managing qualifications
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    public class VesselController : ControllerBase
    {
        /// <summary>
        /// Service for handling qualification operations
        /// </summary>
        private readonly VesselService _vesselService;

        /// <summary>
        /// Constructor
        /// </summary>
        /// <param name="vesselService">
        /// Service for handling qualification operations
        /// </param>
        public VesselController(VesselService vesselService)
        {
            _vesselService = vesselService;
        }

        /// <summary>
        /// Get a Vessel by its business identifier (VesselImo)
        /// </summary>
        /// <param name="vesselImo">
        /// The business identifier of the Vessel to retrieve
        /// </param>
        /// <returns>
        /// The Vessel with the specified business identifier, or a 404 Not Found if it doesn't exist
        /// </returns>
        [HttpGet("VesselDto/{vesselDto}")]
        public async Task<ActionResult<VesselDto>> getVesselByIMO(string vesselImo)
        {
            var vessel = await _vesselService.getVesselByIMO(vesselImo);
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
