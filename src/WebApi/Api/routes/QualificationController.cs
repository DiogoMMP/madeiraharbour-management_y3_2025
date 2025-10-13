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

        // GET: api/Qualification/5
        [HttpGet("{id:long}")]
        public async Task<ActionResult<QualificationDto>> GetById(long id)
        {
            var qualification = await _qualificationService.GetById(id);
            if (qualification == null)
                return NotFound();
            return Ok(qualification);
        }

        // GET: api/Qualification/name/{name}
        [HttpGet("name/{name}")]
        public async Task<ActionResult<QualificationDto>> GetByName(string name)
        {
            var qualification = await _qualificationService.GetByName(name);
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

            // DTO doesn't expose internal DB Id. Use business QualificationId to build the location.
            return CreatedAtAction(nameof(GetByQualificationId), new { qualificationId = createdQualification.QualificationId }, createdQualification);
        }

        // PUT: api/Qualification/{qualificationId}
        // We use the business QualificationId (string) as identifier in the URL because the DTO does not contain the DB numeric Id.
        [HttpPut("{qualificationId}")]
        public async Task<ActionResult<QualificationDto>> Update(string qualificationId, [FromBody] QualificationDto qualificationDTO)
        {
            if (!string.Equals(qualificationId, qualificationDTO.QualificationId, StringComparison.Ordinal))
                return BadRequest(new { Errors = new List<string> { "QualificationId in URL does not match QualificationId in body." } });

            var (isSuccess, updatedQualification, errorMessages) = await _qualificationService.Update(qualificationId, qualificationDTO);

            if (!isSuccess)
            {
                if (errorMessages != null && errorMessages.Contains("Qualification not found."))
                    return NotFound(new { Errors = errorMessages });

                return BadRequest(new { Errors = errorMessages });
            }

            return Ok(updatedQualification);
        }

    }

}

