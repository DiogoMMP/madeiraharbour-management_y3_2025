using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;


namespace Api.routes
{

    /// <summary>
    /// Controller for managing VesselType entities.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin, PortAuthority, LogisticsOperator")]
    public class VesselTypeController : ControllerBase
    {

        /// <summary>
        /// The service for VesselType operations.
        /// </summary>
        private readonly VesselTypeService _vesselTypeService;
        
        /// <summary>
        /// Constructor for the VesselTypeController.
        /// </summary>
        public VesselTypeController(VesselTypeService vesselTypeService)
        {
            _vesselTypeService = vesselTypeService;
        }
        
        /// <summary>
        /// Gets all VesselTypes.
        /// </summary>
        /// <returns>
        /// A list of <see cref="VesselTypeDTO"/> representing all VesselTypes.
        /// </returns>
        [HttpGet]
        public async Task<ActionResult<IEnumerable<VesselTypeDTO>>> GetAll()
        {
            var vesselTypes = await _vesselTypeService.GetAll();
            return Ok(vesselTypes);
        }
        
        /// <summary>
        /// Gets a VesselType by its name.
        /// </summary>
        /// <param name="vesselTypeName">The name of the VesselType.</param>
        /// <returns>
        /// The <see cref="VesselTypeDTO"/> representing the VesselType with the specified name.
        /// </returns>
        [HttpGet("Get_VesselType_With_Name/{vesselTypeName}")]
        public async Task<ActionResult<VesselTypeDTO>> GetVesselTypeByName([FromRoute] string vesselTypeName)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByNameAsync(vesselTypeName);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        }
        
        /// <summary>
        /// Gets a VesselType by its description.
        /// </summary>
        /// <param name="vesselTypeDesc">The description of the VesselType.</param>
        /// <returns>
        /// The <see cref="VesselTypeDTO"/> representing the VesselType with the specified description.
        /// </returns>
        [HttpGet("VesselType_With_Description/{vesselTypeDesc}")]
        public async Task<ActionResult<VesselTypeDTO>> GetVesselTypeByDesc([FromRoute] string vesselTypeDesc)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByDescAsync(vesselTypeDesc);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        } 
        
        /// <summary>
        /// Creates a new VesselType.
        /// </summary>
        /// <param name="vesselTypeDto">The DTO representing the VesselType to create.</param>
        /// <returns>
        /// The created <see cref="VesselTypeDTO"/>.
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
                return StatusCode(500, new { Errors = new List<string> { "Failed to create qualification." } });
            // DTO doesn't expose internal DB Id. Use business QualificationId to build the location.
            return CreatedAtAction(nameof(GetVesselTypeByName), new { vesselTypeName = createdVesselType.VesselTypeName }, createdVesselType);
  
        }
        
        /// <summary>
        /// Updates an existing VesselType.
        /// </summary>
        /// <param name="vesselTypeName">The name of the VesselType to update.</param>
        /// <param name="vesselTypeDto">The DTO representing the updated VesselType.</param>
        /// <returns>
        /// The updated <see cref="VesselTypeDTO"/>.
        /// </returns>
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

            // Return the DTO back to the caller to reflect the updated state
            return Ok(vesselTypeDto);
        }
        
    }


}