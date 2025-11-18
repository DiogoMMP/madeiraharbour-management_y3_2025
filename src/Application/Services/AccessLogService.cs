using DataModel.DTO;
using DataModel.Repository;

namespace Application.Services;

/// <summary>
/// Service for managing access log entries.
/// </summary>
public class AccessLogService
{
    /// <summary>
    /// The access log repository.
    /// </summary>
    private readonly AccessLogRepository _repository;

    /// <summary>
    /// Initializes a new instance of the <see cref="AccessLogService"/> class.
    /// </summary>
    /// <param name="repository">The access log repository.</param>
    public AccessLogService(AccessLogRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// Retrieves a paginated list of access log entries.
    /// </summary>
    /// <param name="page">The page number (1-based).</param>
    /// <param name="pageSize">The number of entries per page.</param>
    /// <returns>A list of access log entries for the specified page.</returns>
    public async Task<List<AccessLogDto>> GetPagedAsync(int page, int pageSize)
    {
        if (page <= 0) page = 1;
        if (pageSize <= 0) pageSize = 50;

        var all = await _repository.GetAllAsync();

        return all
            .OrderByDescending(l => l.Timestamp)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new AccessLogDto
            {
                Id = l.Id,
                Timestamp = l.Timestamp,
                UserName = l.UserName,
                Role = l.Role,
                Method = l.Method,
                Path = l.Path,
                StatusCode = l.StatusCode,
                RemoteIp = l.RemoteIp
            })
            .ToList();
    }
    
    public Task<int> CountAsync() => _repository.CountAsync();
}