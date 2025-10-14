using Application.DTO;
using Application.Services;
using Microsoft.AspNetCore.Mvc;


namespace Api.routes
{
    /// <summary>
    /// Controller for managing qualifications
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    public class QualificationController : ControllerBase
    {
        /// <summary>
        /// Service for handling qualification operations
        /// </summary>
        private readonly QualificationService _qualificationService;

        /// <summary>
        /// Constructor
        /// </summary>
        /// <param name="qualificationService">
        /// Service for handling qualification operations
        /// </param>
        public QualificationController(QualificationService qualificationService)
        {
            _qualificationService = qualificationService;
        }

        /// <summary>
        /// Get all qualifications
        /// </summary>
        /// <returns>
        /// A list of all qualifications
        /// </returns>
        [HttpGet]
        public async Task<ActionResult<IEnumerable<QualificationDto>>> GetAll()
        {
            var qualifications = await _qualificationService.GetAll();
            return Ok(qualifications);
        }

        /// <summary>
        /// Get a qualification by its name
        /// </summary>
        /// <param name="qualificationName">
        /// The name of the qualification to retrieve
        /// </param>
        /// <returns>
        /// The qualification with the specified name, or a 404 Not Found if it doesn't exist
        /// </returns>
        [HttpGet("name/{qualificationName}")]
        public async Task<ActionResult<QualificationDto>> GetByName([FromRoute] string qualificationName)
        {
            var qualification = await _qualificationService.GetByName(qualificationName);
            if (qualification == null)
                return NotFound();
            return Ok(qualification);
        }

        /// <summary>
        /// Get a qualification by its business identifier (QualificationId)
        /// </summary>
        /// <param name="qualificationId">
        /// The business identifier of the qualification to retrieve
        /// </param>
        /// <returns>
        /// The qualification with the specified business identifier, or a 404 Not Found if it doesn't exist
        /// </returns>
        [HttpGet("qualificationId/{qualificationId}")]
        public async Task<ActionResult<QualificationDto>> GetByQualificationId(string qualificationId)
        {
            var qualification = await _qualificationService.GetByQualificationId(qualificationId);
            if (qualification == null)
                return NotFound();
            return Ok(qualification);
        }

        /// <summary>
        /// Create a new qualification
        /// </summary>
        /// <param name="qualificationDTO">
        /// The qualification data to create
        /// </param>
        /// <returns>
        /// The created qualification, or a 400 Bad Request if the input is invalid
        /// </returns>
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

        /// <summary>
        /// Update an existing qualification
        /// </summary>
        /// <param name="qualificationId">
        /// The business identifier of the qualification to update
        /// </param>
        /// <param name="qualificationDTO">
        /// The updated qualification data
        /// </param>
        /// <returns>
        /// The updated qualification, or a 400 Bad Request if the input is invalid, or a 404 Not Found if the qualification doesn't exist
        /// </returns>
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
