using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Mvc;

namespace Api.routes
{
    /// <summary>
    /// API controller for managing vessel types.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    public class VesselTypeController : ControllerBase
    {
        /// <summary>
        /// Service for vessel type operations.
        /// </summary>
        private readonly VesselTypeService _vesselTypeService;

        /// <summary>
        /// Initializes a new instance of the <see cref="VesselTypeController"/> class.
        /// </summary>
        /// <param name="vesselTypeService">Service for vessel type operations.</param>
        public VesselTypeController(VesselTypeService vesselTypeService)
        {
            _vesselTypeService = vesselTypeService;
        }

        /// <summary>
        /// Retrieves all vessel types.
        /// </summary>
        /// <returns>A collection of <see cref="VesselTypeDTO"/> objects.</returns>
        [HttpGet]
        public async Task<ActionResult<IEnumerable<VesselTypeDTO>>> GetAll()
        {
            var vesselTypes = await _vesselTypeService.GetAll();
            return Ok(vesselTypes);
        }

        /// <summary>
        /// Retrieves a vessel type by its name.
        /// </summary>
        /// <param name="vesselTypeName">The name of the vessel type to retrieve.</param>
        /// <returns>A <see cref="VesselTypeDTO"/> if found; otherwise, NotFound.</returns>
        [HttpGet("Get_VesselType_to_Update/{vesselTypeName}")]
        public async Task<ActionResult<VesselTypeDTO>> GetVesselTypeByName([FromRoute] string vesselTypeName)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByNameAsync(vesselTypeName);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        }

        /// <summary>
        /// Retrieves a vessel type by its description.
        /// </summary>
        /// <param name="vesselTypeDesc">The description of the vessel type.</param>
        /// <returns>A <see cref="VesselTypeDTO"/> if found; otherwise, NotFound.</returns>
        [HttpGet("VesselType_With_Description/{vesselTypeDesc}")]
        public async Task<ActionResult<VesselTypeDTO>> GetVesselTypeByDesc([FromRoute] string vesselTypeDesc)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByDescAsync(vesselTypeDesc);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        }

        /// <summary>
        /// Creates a new vessel type.
        /// </summary>
        /// <param name="vesselTypeDto">The <see cref="VesselTypeDTO"/> containing the vessel type details to create.</param>
        /// <returns>
        /// A <see cref="VesselTypeDTO"/> representing the created vessel type, or appropriate error responses if creation fails.
        /// </returns>
        [HttpPost("Create_VesselType")]
        public async Task<ActionResult<VesselTypeDTO>> AddVesselType([FromBody] VesselTypeDTO vesselTypeDto)
        {
            var (isSuccess, createdVesselType, errorMessages) = await _vesselTypeService.CreateAsync(vesselTypeDto);

            if (!isSuccess)
            {
                if (errorMessages.Contains("Not found"))
                    return NotFound(new { Errors = errorMessages });
                return BadRequest(new { Errors = errorMessages });
            }

            if (createdVesselType == null)
                return StatusCode(500, new { Errors = new List<string> { "Failed to create vessel type." } });

            return CreatedAtAction(nameof(GetVesselTypeByName), new { vesselTypeName = createdVesselType.VesselTypeName }, createdVesselType);
        }

        /// <summary>
        /// Updates an existing vessel type.
        /// </summary>
        /// <param name="vesselTypeName">The name of the vessel type to update.</param>
        /// <param name="vesselTypeDto">The <see cref="VesselTypeDTO"/> containing updated details.</param>
        /// <returns>Ok if successful; otherwise, NotFound or BadRequest with errors.</returns>
        [HttpPut("Update_VesselType/{vesselTypeName}")]
        public async Task<ActionResult<VesselTypeDTO>> UpdVesselType([FromRoute] string vesselTypeName, [FromBody] VesselTypeDTO vesselTypeDto)
        {
            var errorMessages = new List<string>();
            bool isSuccess = await _vesselTypeService.UpdAsync(vesselTypeName, vesselTypeDto, errorMessages);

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
