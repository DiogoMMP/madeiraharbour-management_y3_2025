using DataModel.Model;
using Microsoft.EntityFrameworkCore;
using Domain.Model.User.Entities;
using DataModel.Mapper;

namespace DataModel.Repository
{
    public class ExternalIdentityRepository
    {
        private readonly DbContext _context;

        public ExternalIdentityRepository(DbContext context)
        {
            _context = context;
        }

        public async Task<ExternalIdentityModel?> FindAsync(string provider, string providerId)
        {
            if (string.IsNullOrWhiteSpace(provider) || string.IsNullOrWhiteSpace(providerId)) return null;
            return await _context.Set<ExternalIdentityModel>().FirstOrDefaultAsync(e => e.Provider == provider && e.ProviderId == providerId);
        }

        public async Task CreateAsync(ExternalIdentityModel model)
        {
            _context.Set<ExternalIdentityModel>().Add(model);
            await _context.SaveChangesAsync();
        }
    }
}

