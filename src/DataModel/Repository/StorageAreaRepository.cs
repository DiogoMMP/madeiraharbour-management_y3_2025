// filepath: /Users/tiagosampaio/Documents/ISEP/3Ano/LAPR5/LEI-SEM5-PI-2025-26-3DI-01/src/DataModel/Repository/StorageAreaRepository.cs
using DataModel.Mapper;
using DataModel.Model;
using Domain.Model.StorageArea.Entities;
using Domain.Model.StorageArea.ValueObjects;
using Domain.Model.Shared;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;

namespace DataModel.Repository;

public class StorageAreaRepository : GenericRepository<StorageArea>, IStorageAreaRepository
{
    private readonly StorageAreaMapper _storageAreaMapper;

    public StorageAreaRepository(DbContext context, StorageAreaMapper mapper) : base(context)
    {
        _storageAreaMapper = mapper;
    }

    public async Task<IEnumerable<StorageArea>> GetStorageAreasAsync()
    {
        try
        {
            var storageAreasDataModel = await _context.Set<StorageAreaModel>()
                .Include(s => s.Containers)
                .ToListAsync();

            return _storageAreaMapper.ToDomain(storageAreasDataModel);
        }
        catch (Exception e)
        {
            Console.WriteLine(e);
            throw;
        }
    }

    public async Task<StorageArea?> GetStorageAreaByStorageIdAsync(StorageId id)
    {
        var model = await _context.Set<StorageAreaModel>()
            .Include(s => s.Containers)
            .FirstOrDefaultAsync(s => s.StorageId == id.Value);

        if (model == null) return null;
        return _storageAreaMapper.ToDomain(model);
    }

    public Task<IEnumerable<StorageArea?>> GetStorageAreaByLocationAsync(Location location)
    {
        var model = _context.Set<StorageAreaModel>()
            .Include(s => s.Containers)
            .Where(s => s.Location == location.Value)
            .ToListAsync();
   
        return Task.FromResult(_storageAreaMapper.ToDomain(model.Result).Cast<StorageArea?>());
    }

    public async Task<StorageArea> Register(StorageArea storageArea)
    {
        var dataModel = _storageAreaMapper.ToDataModel(storageArea);

        // Resolve container models (assume containers already tracked/managed by ContainerRepository behavior)
        var trackedContainers = new List<ContainerModel>();
        foreach (var c in dataModel.Containers)
        {
            // Try to find existing container model by id
            var existing = await _context.Set<ContainerModel>().FirstOrDefaultAsync(x => x.ContainerId == c.ContainerId);
            if (existing != null)
                trackedContainers.Add(existing);
            else
            {
                _context.Set<ContainerModel>().Add(c);
                trackedContainers.Add(c);
            }
        }

        dataModel.Containers = trackedContainers;

        var entry = _context.Set<StorageAreaModel>().Add(dataModel);
        await _context.SaveChangesAsync();

        return _storageAreaMapper.ToDomain(entry.Entity);
    }

    public async Task<StorageArea?> Update(StorageId currentStorageId, StorageArea storageArea, List<string> errorMessages)
    {
        if (string.IsNullOrWhiteSpace(currentStorageId.Value))
        {
            errorMessages.Add("Invalid currentStorageId");
            return null;
        }

        var model = await _context.Set<StorageAreaModel>()
            .Include(s => s.Containers)
            .FirstOrDefaultAsync(s => s.StorageId == currentStorageId.Value);

        if (model == null)
        {
            errorMessages.Add("Not found");
            return null;
        }

        _storageAreaMapper.UpdateDataModel(model, storageArea);

        // Resolve containers to tracked instances (deduplicate by ContainerId)
        var incoming = model.Containers;
        var incomingIds = incoming.Select(c => c.ContainerId).ToList();

        var tracked = await _context.Set<ContainerModel>()
            .Where(c => incomingIds.Contains(c.ContainerId))
            .ToListAsync();

        model.Containers.Clear();
        foreach (var t in tracked) model.Containers.Add(t);

        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        return _storageAreaMapper.ToDomain(model);
    }

    public async Task<StorageArea?> AddContainer(StorageId storageId, string containerId, List<string> errorMessages)
    {
        if (string.IsNullOrWhiteSpace(storageId.Value))
        {
            errorMessages.Add("Invalid storageId");
            return null;
        }

        if (string.IsNullOrWhiteSpace(containerId))
        {
            errorMessages.Add("Invalid containerId");
            return null;
        }

        var model = await _context.Set<StorageAreaModel>()
            .Include(s => s.Containers)
            .FirstOrDefaultAsync(s => s.StorageId == storageId.Value);

        if (model == null)
        {
            errorMessages.Add("Not found");
            return null;
        }

        // Try to find the container model in the DB
        var containerModel = await _context.Set<ContainerModel>().FirstOrDefaultAsync(c => c.ContainerId == containerId);
        if (containerModel == null)
        {
            errorMessages.Add("Container not found.");
            return null;
        }

        // If already attached, no-op
        if (model.Containers.Any(c => string.Equals(c.ContainerId, containerId, StringComparison.Ordinal)))
        {
            // return current mapped domain entity
            return _storageAreaMapper.ToDomain(model);
        }

        model.Containers.Add(containerModel);
        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        return _storageAreaMapper.ToDomain(model);
    }


    public async Task<StorageArea?> RemoveContainer(StorageId storageId, string containerId, List<string> errors)
    {
        if (string.IsNullOrWhiteSpace(storageId.Value))
        {
            errors.Add("Invalid storageId");
            return null;
        }

        if (string.IsNullOrWhiteSpace(containerId))
        {
            errors.Add("Invalid containerId");
            return null;
        }

        var model = await _context.Set<StorageAreaModel>()
            .Include(s => s.Containers)
            .FirstOrDefaultAsync(s => s.StorageId == storageId.Value);

        if (model == null)
        {
            errors.Add("Not found");
            return null;
        }

        // Try to find the container model in the DB
        var containerModel = await _context.Set<ContainerModel>().FirstOrDefaultAsync(c => c.ContainerId == containerId);
        if (containerModel == null)
        {
            errors.Add("Container not found.");
            return null;
        }

        // If not attached, no-op and return current mapped domain entity
        if (!model.Containers.Any(c => string.Equals(c.ContainerId, containerId, StringComparison.Ordinal)))
        {
            return _storageAreaMapper.ToDomain(model);
        }

        // Remove the container from the relationship
        model.Containers.RemoveAll(c => string.Equals(c.ContainerId, containerId, StringComparison.Ordinal));
        _context.Entry(model).State = EntityState.Modified;
        await _context.SaveChangesAsync();

        return _storageAreaMapper.ToDomain(model);
    }

    public async Task<bool> StorageAreaExistsStorageId(StorageId id)
    {
        return await _context.Set<StorageAreaModel>().AnyAsync(e => e.StorageId == id.Value);
    }
}
