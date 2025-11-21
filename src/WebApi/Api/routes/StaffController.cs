using DataModel.DTO;
using Application.Services;
using Microsoft.AspNetCore.Mvc;
using Domain.Model.Staff.ValueObjects;
using Microsoft.AspNetCore.Authorization;

namespace Api.routes
{
    /// <summary>
    /// Controller for managing staff members
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin, LogisticsOperator")]
    public class StaffController : ControllerBase
    {
        /// <summary>
        /// Service for handling staff operations
        /// </summary>
        private readonly StaffService _staffService;

        /// <summary>
        /// Constructor
        /// </summary>
        /// <param name="staffService">
        /// Service for handling staff operations
        /// </param>
        public StaffController(StaffService staffService)
        {
            _staffService = staffService;
        }

        /// <summary>
        /// Get all staff members
        /// </summary>
        /// <returns>
        /// A list of all staff members
        /// </returns>
        [HttpGet]
        public async Task<ActionResult<IEnumerable<StaffDto>>> GetAll()
        {
            var staffs = await _staffService.GetAll();
            return Ok(staffs);
        }

        /// <summary>
        /// Get qualifications by staff ID
        /// </summary>
        /// <param name="staffId">
        /// The staff ID of the staff member whose qualifications to retrieve
        /// </param>
        /// <returns>
        /// A list of qualifications for the specified staff member
        /// </returns>
        [HttpGet("{staffId}/qualifications")]
        public async Task<ActionResult<IEnumerable<QualificationDto>>> GetQualificationsByStaffIdAsync(string staffId)
        {
            var qualifications = await _staffService.GetQualificationsByStaffIdAsync(staffId);
            return Ok(qualifications);
        }

        /// <summary>
        /// Get a staff member by their staff ID
        /// </summary>
        /// <param name="staffId">
        /// The staff ID of the staff member to retrieve
        /// </param>
        /// <returns>
        /// The staff member with the specified staff ID, or a 404 Not Found if they don't exist
        /// </returns>
        [HttpGet("{staffId}")]
        public async Task<ActionResult<StaffDto>> GetByStaffId([FromRoute] string staffId)
        {
            var staff = await _staffService.GetByStaffIdAsync(staffId);
            if (staff == null) return NotFound();
            return Ok(staff);
        }

        /// <summary>
        /// Get staff members by name
        /// </summary>
        /// <param name="name">
        /// The name of the staff members to retrieve
        /// </param>
        /// <returns>
        /// A list of staff members with the specified name
        /// </returns>
        [HttpGet("name/{name}")]
        public async Task<ActionResult<IEnumerable<StaffDto>>> GetByName([FromRoute] string name)
        {
            var staffs = await _staffService.GetByNameAsync(name);
            return Ok(staffs);
        }

        /// <summary>
        /// Get staff members by their status
        /// </summary>
        /// <param name="status">
        /// The status of the staff members to retrieve
        /// </param>
        /// <returns>
        /// A list of staff members with the specified status
        /// </returns>
        [HttpGet("status/{status}")]
        public async Task<ActionResult<IEnumerable<StaffDto>>> GetByStatus([FromRoute] string status)
        {
            if (!Enum.TryParse<StaffMemberStatus>(status, ignoreCase: true, out var parsed))
                return BadRequest(new { Errors = new[] { "Invalid status value" } });

            var staffs = await _staffService.GetByStatusAsync(parsed);
            return Ok(staffs);
        }

        /// <summary>
        /// Get staff members by qualification
        /// </summary>
        /// <param name="qualificationNames">
        /// The qualification names of the staff members to retrieve (sent in the query string as repeated parameters, e.g. ?qualificationNames=Deck&amp;qualificationNames=Engineer)
        /// </param>
        /// <returns>
        /// A list of staff members with the specified qualification names
        /// </returns>
        [HttpGet("by-qualification-names")]
        public async Task<ActionResult<IEnumerable<StaffDto>>> GetByQualificationNames([FromQuery(Name = "qualificationNames")] string[]? qualificationNames)
        {
            try
            {
                if (qualificationNames == null || qualificationNames.Length == 0)
                    return BadRequest(new { Errors = new[] { "No qualification names provided (query parameter 'qualificationNames' is required)" } });
                var staffs = await _staffService.GetByQualificationAsync(qualificationNames);
                return Ok(staffs);
            }
            catch (ArgumentException ae)
            {
                return BadRequest(new { Errors = new[] { ae.Message } });
            }
            catch (Exception e)
            {
                return StatusCode(500, new { Errors = new[] { $"Error while getting qualifications by name: {e.Message}" } });
            }
        }
        
        /// <summary>
        /// Get staff assigned to a given physical resource (crane) by its business id/string.
        /// </summary>
        /// <param name="physicalResourceId">The business id/code of the physical resource</param>
        /// <returns>A list of staff members assigned to the specified physical resource</returns>
        [HttpGet("assigned/{physicalResourceId}")]
        public async Task<ActionResult<IEnumerable<StaffDto>>> GetStaffAssignedToPhysicalResource([FromRoute] string physicalResourceId)
        {
            if (string.IsNullOrWhiteSpace(physicalResourceId)) return BadRequest(new { Errors = new[] { "physicalResourceId is required" } });
            try
            {
                var staffs = await _staffService.GetStaffByAssignedPhysicalResourceIdAsync(physicalResourceId);
                return Ok(staffs);
            }
            catch (Exception e)
            {
                return StatusCode(500, new { Errors = new[] { $"Error while getting staff assigned to physical resource: {e.Message}" } });
            }
        }

        /// <summary>
        /// Create a new staff member
        /// </summary>
        /// <param name="staffDto">
        /// The staff member data to create
        /// </param>
        /// <returns>
        /// The created staff member, or a 400 Bad Request if there were validation errors
        /// </returns>
        [HttpPost]
        public async Task<ActionResult<StaffDto>> Create([FromBody] StaffDto staffDto)
        {
            try
            {
                var (created, errors) = await _staffService.CreateAsync(staffDto);

                if (errors.Count > 0)
                    return BadRequest(new { Errors = errors });

                if (created == null)
                    return StatusCode(500, new { Errors = new List<string> { "Failed to create staff." } });

                return CreatedAtAction(nameof(GetByStaffId), new { staffId = created.StaffMemberId }, created);
            }
            catch (Exception e)
            {
                return StatusCode(500, new { Errors = new[] { $"Error while creating staff: {e.Message}" } });
            }
           
        }

        /// <summary>
        /// Update an existing staff member
        /// </summary>
        /// <param name="currentStaffId">
        /// The current staff ID of the staff member to update
        /// </param>
        /// <param name="staffDto">
        /// The updated staff member data
        /// </param>
        /// <returns>
        /// The updated staff member, or a 400 Bad Request if there were validation errors, or a 404 Not Found if the staff member doesn't exist
        /// </returns>
        [HttpPut("update/{currentStaffId}")]
        public async Task<ActionResult<StaffDto>> Update([FromRoute] string currentStaffId, [FromBody] StaffDto staffDto)
        {
            try
            {
                var (updated, errors) = await _staffService.UpdateAsync(currentStaffId, staffDto);

                if (errors.Count > 0)
                {
                    if (errors.Contains("Not found") || errors.Contains("Current staff not found"))
                        return NotFound(new { Errors = errors });
                    return BadRequest(new { Errors = errors });
                }

                if (updated == null)
                    return StatusCode(500, new { Errors = new List<string> { "Failed to update staff." } });

                var idToFetch = !string.IsNullOrWhiteSpace(staffDto.StaffMemberId) ? staffDto.StaffMemberId : currentStaffId;
                var refreshed = await _staffService.GetByStaffIdAsync(idToFetch);
                return Ok(refreshed);
            }
            catch (Exception e)
            {
                return StatusCode(500, new { Errors = new[] { $"Error while updating staff: {e.Message}" } });
            }
        }

        /// <summary>
        /// Deactivate a staff member
        /// </summary>
        /// <param name="staffId">
        /// The staff ID of the staff member to deactivate
        /// </param>
        /// <returns>
        /// The deactivated staff member, or a 404 Not Found if they don't exist
        /// </returns>
        [HttpPut("deactivate/{staffId}")]
        public async Task<ActionResult<StaffDto>> Deactivate([FromRoute] string staffId)
        {
            var staffDto = await _staffService.GetByStaffIdAsync(staffId);
            if (staffDto == null) return NotFound();

            var result = await _staffService.DeactivateAsync(staffDto);
            if (result == null) return StatusCode(500, new { Errors = new List<string> { "Failed to deactivate staff." } });

            return Ok(result);
        }

        /// <summary>
        /// Activate a staff member
        /// </summary>
        /// <param name="staffId">
        /// The staff ID of the staff member to activate
        /// </param>
        /// <returns>
        /// The activated staff member, or a 404 Not Found if they don't exist
        /// </returns>
        [HttpPut("activate/{staffId}")]
        public async Task<ActionResult<StaffDto>> Activate([FromRoute] string staffId)
        {
            var staffDto = await _staffService.GetByStaffIdAsync(staffId);
            if (staffDto == null) return NotFound();

            var result = await _staffService.ActivateAsync(staffDto);
            if (result == null) return StatusCode(500, new { Errors = new List<string> { "Failed to activate staff." } });

            return Ok(result);
        }
    }
}