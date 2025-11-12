using DataModel.Model;
using Domain.Model.User.Entities;
using Microsoft.EntityFrameworkCore;
using DataModel.Mapper;
using Domain.Repository;

namespace DataModel.Repository
{
    public class UserRepository : IUserRepository
    {
        private readonly DbContext _context;
        private readonly UserMapper _mapper;

        public UserRepository(DbContext context, UserMapper mapper)
        {
            _context = context;
            _mapper = mapper;
        }

        public async Task<User?> GetByExternalAuthIdAsync(string externalAuthId)
        {
            if (string.IsNullOrWhiteSpace(externalAuthId)) return null;
            var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.ExternalAuthId == externalAuthId);
            return _mapper.ToDomain(model);
        }

        public async Task<User?> GetByUserIdAsync(string userId)
        {
            if (string.IsNullOrWhiteSpace(userId)) return null;
            var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.UserId == userId);
            return _mapper.ToDomain(model);
        }

        public async Task<User?> GetByEmailAsync(string email)
        {
            if (string.IsNullOrWhiteSpace(email)) return null;
            // Normalize to lower for case-insensitive lookup. Translate to SQL LOWER(...) via ToLower().
            var normalized = email.Trim().ToLowerInvariant();
            var model = await _context.Set<UserModel>().FirstOrDefaultAsync(u => u.Email != null && u.Email.ToLower() == normalized);
            return _mapper.ToDomain(model);
        }

        public async Task<User?> AddAsync(User user)
        {
            var model = _mapper.ToModel(user);
            var entry = _context.Set<UserModel>().Add(model);
            await _context.SaveChangesAsync();
            return _mapper.ToDomain(entry.Entity);
        }
    }
}
