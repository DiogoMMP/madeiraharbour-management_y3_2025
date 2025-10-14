using Application.DTO;
using Application.Services;
using Microsoft.AspNetCore.Mvc;


namespace Api.routes
{
    [Route("api/[controller]")]
    [ApiController]
    public class QualificationController : ControllerBase
    {
        private readonly QualificationService _qualificationService;

        public QualificationController(QualificationService qualificationService)
        {
            _qualificationService = qualificationService;
        }

        // GET: api/Qualification
        [HttpGet]
        public async Task<ActionResult<IEnumerable<QualificationDto>>> GetAll()
        {
            var qualifications = await _qualificationService.GetAll();
            return Ok(qualifications);
        }

        // GET: api/Qualification/QualificationName/{name}
        [HttpGet("name/{qualificationName}")]
        public async Task<ActionResult<QualificationDto>> GetByName([FromRoute] string qualificationName)
        {
            var qualification = await _qualificationService.GetByName(qualificationName);
            if (qualification == null)
                return NotFound();
            return Ok(qualification);
        }

        // GET: api/Qualification/qualificationId/{qualificationId}
        [HttpGet("qualificationId/{qualificationId}")]
        public async Task<ActionResult<QualificationDto>> GetByQualificationId(string qualificationId)
        {
            var qualification = await _qualificationService.GetByQualificationId(qualificationId);
            if (qualification == null)
                return NotFound();
            return Ok(qualification);
        }

        // POST: api/Qualification
        [HttpPost]
        public async Task<ActionResult<QualificationDto>> Create([FromBody] QualificationDto qualificationDTO)
        {
            var (isSuccess, createdQualification, errorMessages) = await _qualificationService.Create(qualificationDTO);

            if (!isSuccess)
                return BadRequest(new { Errors = errorMessages });

            if (createdQualification == null)
                return StatusCode(500, new { Errors = new List<string> { "Failed to create qualification." } });
            // DTO doesn't expose internal DB Id. Use business QualificationId to build the location.
            return CreatedAtAction(nameof(GetByQualificationId), new { qualificationId = createdQualification.QualificationId }, createdQualification);
        }

        // PUT: api/Qualification/{update}
        // We use the business QualificationId (string) in the URL as the identifier of the resource to update.
        [HttpPut("update/{qualificationId}")]
        public async Task<ActionResult<QualificationDto>> Update([FromRoute] string qualificationId, [FromBody] QualificationDto qualificationDTO)
        {
            // The URL qualificationId is the current identifier for the resource to update.
            // The body (qualificationDTO) should contain the new values (QualificationName and/or QualificationId).

            var errorMessages = new List<string>();
            bool isSuccess = await _qualificationService.Update(qualificationId, qualificationDTO, errorMessages);

            if (!isSuccess)
            {
                if (errorMessages.Contains("Not found"))
                    return NotFound(new { Errors = errorMessages });
                return BadRequest(new { Errors = errorMessages });
            }

            // Determine which id to use to fetch the updated resource: if the client changed the business id
            // return the resource using the new id in the body; otherwise use the original id.
            var idToFetch = !string.IsNullOrWhiteSpace(qualificationDTO.QualificationId) ? qualificationDTO.QualificationId : qualificationId;

            var updatedQualification = await _qualificationService.GetByQualificationId(idToFetch);
            return Ok(updatedQualification);
        }
        
        
    }
    
    
}
