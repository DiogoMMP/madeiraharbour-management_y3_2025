using Domain.Model.User.Entities;

namespace Domain.Repository
{
    public interface IUserRepository
    {
        Task<User?> GetByUserIdAsync(string userId);
        Task<User?> GetByEmailAsync(string email);
        Task<User?> AddAsync(User user);
    }
}
