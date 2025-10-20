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


        [HttpGet("VesselTypeDto/{vesselTypeDto}")]
        public async Task<ActionResult<VesselTypeDTO>> getVesselTypeByName(string vesselTypeName)
        {
            var vesselType = await _vesselTypeService.GetVesselTypeByNameAsync(vesselTypeName);
            if (vesselType == null)
                return NotFound();
            return Ok(vesselType);
        }
        
        
        [HttpPost("VesselTypeDto/{vesselTypeDto}")]
        public async Task<ActionResult<VesselTypeDTO>> addVesselType(VesselTypeDTO vesselTypeDto)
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