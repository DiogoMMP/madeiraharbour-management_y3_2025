using DataModel.Model;
using Microsoft.EntityFrameworkCore;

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
            // Simulate unique constraint behavior for provider+providerId so tests running against
            // InMemory provider receive the same error path as relational DBs.
            var exists = await _context.Set<ExternalIdentityModel>().AnyAsync(e => e.Provider == model.Provider && e.ProviderId == model.ProviderId);
            if (exists)
            {
                // Throw DbUpdateException to mimic a database unique index violation and let callers handle it.
                throw new DbUpdateException("Duplicate external identity.", innerException: null);
            }

            _context.Set<ExternalIdentityModel>().Add(model);
            await _context.SaveChangesAsync();
        }
    }
}
