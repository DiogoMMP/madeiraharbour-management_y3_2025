using Application.Services;
using DataModel.DTO;
using Microsoft.AspNetCore.Mvc;


namespace Api.routes
{

    [Route("api/[controller]")]
    [ApiController]
    public class VesselTypeController : ControllerBase
    {

        private readonly VesselTypeService _vesselTypeService;


        public VesselTypeController(VesselTypeService vesselTypeService)
        {
            _vesselTypeService = vesselTypeService;
        }


        [HttpGet]
        public async Task<ActionResult<IEnumerable<VesselTypeDTO>>> GetAll()
        {
            var vesselTypes = await _vesselTypeService.GetAll();
            return Ok(vesselTypes);
        }
        
        [HttpGet("Get_VesselType_to_Update/{vesselTypeName}")]
        public async Task<ActionResult<VesselTypeDTO>> GetVesselTypeByName([FromRoute] string vesselTypeName)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByNameAsync(vesselTypeName);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        }
        
        [HttpGet("VesselType_With_Description/{vesselTypeDesc}")]
        public async Task<ActionResult<VesselTypeDTO>> GetVesselTypeByDesc([FromRoute] string vesselTypeDesc)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByDescAsync(vesselTypeDesc);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        } 
        
        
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