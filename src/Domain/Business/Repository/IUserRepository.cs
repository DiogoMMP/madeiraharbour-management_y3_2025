using Domain.Model.User.Entities;
using Domain.Model.User.ValueObjects;

namespace Domain.Repository
{
    public interface IUserRepository
    {
        Task<IEnumerable<User>> GetAllAsync();
        Task<User?> GetByUserIdAsync(string userId);
        Task<User?> GetByEmailAsync(string email);
        Task<User?> AddAsync(User user);
        Task<User?> AddRoleAsync(string userId, Role role);
        Task<User?> UpdateStatusAsync(string userId, Status status);
    }
}
