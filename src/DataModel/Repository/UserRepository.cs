using DataModel.Model;
using Domain.Model.User.Entities;
using Microsoft.EntityFrameworkCore;
using DataModel.Mapper;
using Domain.Model.User.ValueObjects;
using Domain.Repository;

namespace DataModel.Repository;

/// <summary>
/// Repository for managing User entities.
/// </summary>
public class UserRepository : IUserRepository
{
    /// <summary>
    /// The database context for accessing User data.
    /// </summary>
    private readonly DbContext _context;
    
    /// <summary>
    /// The mapper for converting between User domain entities and data models.
    /// </summary>
    private readonly UserMapper _mapper;

    /// <summary>
    /// Initializes a new instance of the <see cref="UserRepository"/> class.
    /// </summary>
    /// <param name="context">The database context.</param>
    /// <param name="mapper">The mapper for User entities.</param>
    public UserRepository(DbContext context, UserMapper mapper)
    {
        _context = context;
        _mapper = mapper;
    }

    /// <summary>
    /// Retrieves all users from the database.
    /// </summary>
    /// <returns>A collection of <see cref="User"/> entities.</returns>
    public async Task<IEnumerable<User>> GetAllAsync()
    {
        var models = await _context.Set<UserModel>().ToListAsync();
        IEnumerable<User?> users = models.Select(m => _mapper.ToDomain(m));
        return users.Where(u => u != null)!;
    }

    /// <summary>
    /// Retrieves a user by their unique user ID.
    /// </summary>
    /// <param name="userId">
    /// The unique identifier of the user to retrieve.
    /// </param>
    /// <returns>
    /// The user entity if found; otherwise, null.
    /// </returns>
    public async Task<User?> GetByUserIdAsync(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId)) return null;
        var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.UserId == userId);
        return _mapper.ToDomain(model);
    }

    /// <summary>
    /// Retrieves a user by their email address.
    /// </summary>
    /// <param name="email">
    /// The email address of the user to retrieve.
    /// </param>
    /// <returns>
    /// The user entity if found; otherwise, null.
    /// </returns>
    public async Task<User?> GetByEmailAsync(string email)
    {
        if (string.IsNullOrWhiteSpace(email)) return null;
        // Normalize to lower for case-insensitive lookup. Translate to SQL LOWER(...) via ToLower().
        var normalized = email.Trim().ToLowerInvariant();
        var model = await _context.Set<UserModel>()
            .FirstOrDefaultAsync(u => u.Email != null && u.Email.ToLower() == normalized);
        return _mapper.ToDomain(model);
    }

    /// <summary>
    /// Adds a new user to the database.
    /// </summary>
    /// <param name="user">
    /// The user entity to add.
    /// </param>
    /// <returns>
    /// The added user entity with updated information, or null if the operation failed.
    /// </returns>
    public async Task<User?> AddAsync(User user)
    {
        var model = _mapper.ToModel(user);
        var entry = _context.Set<UserModel>().Add(model);
        await _context.SaveChangesAsync();
        return _mapper.ToDomain(entry.Entity);
    }

    /// <summary>
    /// Adds a role to an existing user.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user to whom the role will be added.
    /// </param>
    /// <param name="role">
    /// The role to be added to the user.
    /// </param>
    /// <returns>
    /// The updated user entity if successful; otherwise, null.
    /// </returns>
    public async Task<User?> AddRoleAsync(string userId, Role role)
    {
        var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.UserId == userId);

        if (model == null) return null;

        model.Role = role.ToString();

        _context.Entry(model).State = EntityState.Modified;

        await _context.SaveChangesAsync();

        return _mapper.ToDomain(model);
    }

    /// <summary>
    /// Updates the status of an existing user.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user whose status will be updated.
    /// </param>
    /// <param name="status">
    /// The new status to be set for the user.
    /// </param>
    /// <returns>
    /// The updated user entity if successful; otherwise, null.
    /// </returns>
    public async Task<User?> UpdateStatusAsync(string userId, Status status)
    {
        if (string.IsNullOrWhiteSpace(userId)) return null;
        var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.UserId == userId);
        if (model == null) return null;

        model.Status = status.ToString();
        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return _mapper.ToDomain(model);
    }

    /// <summary>
    /// Updates the profile picture URL of an existing user.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user whose profile picture will be updated.
    /// </param>
    /// <param name="pictureUrl">
    /// The new profile picture URL to be set for the user.
    /// </param>
    /// <returns>
    /// The updated user entity if successful; otherwise, null.
    /// </returns>  
    public async Task<User?> UpdatePictureAsync(string userId, string? pictureUrl)
    {
        if (string.IsNullOrWhiteSpace(userId)) return null;
        var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.UserId == userId);
        if (model == null) return null;

        model.PictureUrl = pictureUrl;
        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return _mapper.ToDomain(model);
    }

    /// <summary>
    /// Updates the picture opt-out status of an existing user.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user whose picture opt-out status will be updated.
    /// </param>
    /// <param name="optOut">
    /// The new opt-out status to be set for the user.
    /// </param>
    /// <returns>
    /// The updated user entity if successful; otherwise, null.
    /// </returns>  
    public async Task<User?> UpdatePictureOptOutAsync(string userId, bool optOut)
    {
        if (string.IsNullOrWhiteSpace(userId)) return null;
        var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.UserId == userId);
        if (model == null) return null;

        model.PictureOptOut = optOut;
        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return _mapper.ToDomain(model);
    }

    /// <summary>
    /// Deletes a user by their unique user ID.
    /// </summary>
    /// <param name="userId">
    /// The unique identifier of the user to delete.
    /// </param>
    /// <returns>
    /// True if the user was deleted; otherwise, false.
    /// </returns>
    public async Task<bool> DeleteAsync(string userId)
    {
        if (string.IsNullOrWhiteSpace(userId)) return false;
        var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.UserId == userId);
        if (model == null) return false;

        _context.Set<UserModel>().Remove(model);
        await _context.SaveChangesAsync();
        return true;
    }

    /// <summary>
    /// Updates the name of a user.
    /// </summary>
    /// <param name="userId">
    /// The ID of the user to update.
    /// </param>
    /// <param name="newName">
    /// The new name to set for the user.
    /// </param>
    /// <returns>
    /// The updated user entity if successful; otherwise, null.
    /// </returns>
    public async Task<bool> UpdateNameAsync(string userId, string newName)
    {
        if (string.IsNullOrWhiteSpace(userId)) return false;
        // Allow empty newName (clients may use empty string to 'delete' the name)
        var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.UserId == userId);
        if (model == null) return false;
        model.Name = newName ?? string.Empty;
        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return true;
    }
}