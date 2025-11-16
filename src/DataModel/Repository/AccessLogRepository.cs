using DataModel.Model;
using Microsoft.EntityFrameworkCore;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing access log entries in the database.
/// </summary>
public class AccessLogRepository
{
    /// <summary>
    /// The database context.
    /// </summary>
    private readonly DatabaseContext _db;

    /// <summary>
    /// Initializes a new instance of the <see cref="AccessLogRepository"/> class.
    /// </summary>
    /// <param name="db">The database context.</param>
    public AccessLogRepository(DatabaseContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Adds a new access log entry to the database.
    /// </summary>
    /// <param name="entry">The access log entry to add.</param>
    public async Task AddAsync(AccessLogModel entry)
    {
        _db.AccessLogs.Add(entry);
        await _db.SaveChangesAsync();
    }
    
    /// <summary>
    /// Retrieves all access log entries from the database.
    /// </summary>
    /// <returns>A list of all access log entries.</returns>
    public Task<List<AccessLogModel>> GetAllAsync() => _db.AccessLogs.ToListAsync();
    
    /// <summary>
    /// Counts the total number of access log entries in the database.
    /// </summary>
    /// <returns>The total count of access log entries.</returns>
    public Task<int> CountAsync() => _db.AccessLogs.CountAsync();
}