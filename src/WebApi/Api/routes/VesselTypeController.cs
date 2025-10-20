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
        

        [HttpGet("Get Vessel Type to update/{vesselTypeName}")]
        public async Task<ActionResult<VesselTypeDTO>> getVesselTypeByName([FromBody] string vesselTypeName)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByNameAsync(vesselTypeName);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        }
        
        
        [HttpGet("Vessel Type with a description/{vesselTypeDesc}")]
        public async Task<ActionResult<VesselTypeDTO>> getVesselTypeByDesc([FromBody] string vesselTypeDesc)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByDescAsync(vesselTypeDesc);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        } 
        
        
        [HttpPost("VesselType/{vesselTypeDto}")]
        public async Task<ActionResult<VesselTypeDTO>> UpdVesselType([FromBody] VesselTypeDTO vesselTypeDto)
        {
            var errorMessages = new List<string>();
            bool isSuccess = await _vesselTypeService.CreateUpdAsync(vesselTypeDto);

            if (!isSuccess)
            {
                if (errorMessages.Contains("Not found"))
                    return NotFound(new { Errors = errorMessages });
                return BadRequest(new { Errors = errorMessages });
            }

            return Ok(true);
        }
        
        
        [HttpPut("VesselType/{vesselTypeDto}")]
        public async Task<ActionResult<VesselTypeDTO>> AddVesselType([FromBody] VesselTypeDTO vesselTypeDto)
        {
            var errorMessages = new List<string>();
            bool isSuccess = await _vesselTypeService.CreateUpdAsync(vesselTypeDto);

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