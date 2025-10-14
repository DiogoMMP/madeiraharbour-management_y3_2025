using System.Linq.Expressions;
using Domain.Repository;
using Microsoft.EntityFrameworkCore;


namespace DataModel.Repository
{
    /// <summary>
    /// Generic repository implementation for data access using Entity Framework Core.
    /// </summary>
    /// <typeparam name="T">
    /// The type of the entity to be managed by the repository.
    /// </typeparam>
    public class GenericRepository<T> : IGenericRepository<T> where T : class
    {
        /// <summary>
        /// Database context instance
        /// </summary>
        protected readonly DbContext _context;

        /// <summary>
        /// Constructor to initialize the repository with a database context
        /// </summary>
        /// <param name="context">
        /// The database context to be used by the repository
        /// </param> 
        public GenericRepository(DbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Adds an entity to the database context
        /// </summary>
        /// <param name="entity">
        /// The entity to be added to the database
        /// </param> 
        public void Add(T entity)
        {
            _context.Set<T>().Add(entity);
        }

        /// <summary>
        /// Adds a range of entities to the database context
        /// </summary>
        /// <param name="entities">
        /// The entities to be added to the database
        /// </param> 
        public void AddRange(IEnumerable<T> entities)
        {
            _context.Set<T>().AddRange(entities);
        }

        /// <summary>
        /// Finds entities in the database context that match the given expression
        /// </summary>
        /// <param name="expression">
        /// The expression to filter the entities
        /// </param> 
        /// <returns>
        /// The entities that match the given expression
        /// </returns> 
        public IEnumerable<T> Find(Expression<Func<T, bool>> expression)
        {
            return _context.Set<T>().Where(expression);
        }

        /// <summary>
        /// Gets all entities from the database context
        /// </summary>
        /// <returns>
        /// All entities from the database context
        /// </returns> 
        public IEnumerable<T> GetAll()
        {
            return _context.Set<T>().ToList();
        }

        /// <summary>
        /// Gets an entity by its integer ID from the database context
        /// </summary>
        /// <param name="id">
        /// The integer ID of the entity to be retrieved
        /// </param> 
        /// <returns>
        /// The entity with the given integer ID, or null if not found
        /// </returns> 
        public T? GetById(int id)
        {
            return _context.Set<T>().Find(id);
        }

        /// <summary>
        /// Gets an entity by its GUID ID from the database context
        /// </summary>
        /// <param name="id">
        /// The GUID ID of the entity to be retrieved
        /// </param> 
        /// <returns>
        /// The entity with the given GUID ID, or null if not found
        /// </returns> 
        public T? GetById(Guid id)
        {
            return _context.Set<T>().Find(id);
        }

        /// <summary>
        /// Removes an entity from the database context
        /// </summary>
        /// <param name="entity">
        /// The entity to be removed from the database
        /// </param> 
        public void Remove(T entity)
        {
            _context.Set<T>().Remove(entity);
        }

        /// <summary>
        /// Removes a range of entities from the database context
        /// </summary>
        /// <param name="entities">
        /// The entities to be removed from the database
        /// </param> 
        public void RemoveRange(IEnumerable<T> entities)
        {
            _context.Set<T>().RemoveRange(entities);
        }
    }


    /// <summary>
    /// Generic repository implementation for data access using Entity Framework Core.
    /// </summary>
    public class GenericRepository : IGenericRepository
    {
        /// <summary>
        /// Database context instance.
        /// </summary>
        protected readonly DbContext _context;


        /// <summary>
        /// Constructor to initialize the repository with a database context.
        /// </summary>
        /// <param name="context">
        /// The database context to be used by the repository.
        /// </param>
        public GenericRepository(DbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Adds an entity to the database context asynchronously.
        /// </summary>
        /// <param name="entity">
        /// The entity to be added to the database.
        /// </param>
        /// <typeparam name="T">
        /// The type of the entity to be added.
        /// </typeparam>
        async Task IGenericRepository.AddAsync<T>(T entity) where T : class
        {
            await _context.Set<T>().AddAsync(entity);
        }

        /// <summary>
        /// Adds a range of entities to the database context asynchronously.
        /// </summary>
        /// <param name="entities">
        /// The entities to be added to the database.
        /// </param>
        /// <typeparam name="T">
        /// The type of the entities to be added.
        /// </typeparam>
        async Task IGenericRepository.AddRangeAsync<T>(IEnumerable<T> entities) where T : class
        {
            await _context.Set<T>().AddRangeAsync(entities);
        }

        /// <summary>
        /// Finds entities in the database context that match the given expression asynchronously.
        /// </summary>
        /// <param name="expression">
        /// The expression to filter the entities.
        /// </param>
        /// <typeparam name="T">
        /// The type of the entities to be found.
        /// </typeparam>
        /// <returns>
        /// The entities that match the given expression.
        /// </returns>
        async Task<IEnumerable<T>> IGenericRepository.FindAsync<T>(Expression<Func<T, bool>> expression) where T : class
        {
            return await _context.Set<T>().Where(expression).ToListAsync();
        }

        /// <summary>
        /// Gets all entities from the database context asynchronously.
        /// </summary>
        /// <typeparam name="T">
        /// The type of the entities to be retrieved.
        /// </typeparam>
        /// <returns>
        ///  All entities from the database context.
        /// </returns>
        async Task<IEnumerable<T>> IGenericRepository.GetAllAsync<T>() where T : class
        {
            return await _context.Set<T>().ToListAsync();
        }

        /// <summary>
        /// Gets an entity by its integer ID from the database context asynchronously.
        /// </summary>
        /// <param name="id">
        /// The integer ID of the entity to be retrieved.
        /// </param>
        /// <typeparam name="T">
        /// The type of the entity to be retrieved.
        /// </typeparam>
        /// <returns>
        /// The entity with the given integer ID, or null if not found.
        /// </returns>
        async Task<T?> IGenericRepository.GetByIdAsync<T>(int id) where T : class
        {
            return await _context.Set<T>().FindAsync(id);
        }

        /// <summary>
        /// Gets an entity by its GUID ID from the database context asynchronously.
        /// </summary>
        /// <param name="id">
        /// The GUID ID of the entity to be retrieved.
        /// </param>
        /// <typeparam name="T">
        /// The type of the entity to be retrieved.
        /// </typeparam>
        /// <returns>
        /// The entity with the given GUID ID, or null if not found.
        /// </returns>
        async Task<T?> IGenericRepository.GetByIdAsync<T>(Guid id) where T : class
        {
            return await _context.Set<T>().FindAsync(id);
        }

        /// <summary>
        /// Removes an entity from the database context.
        /// </summary>
        /// <param name="entity">
        /// The entity to be removed from the database.
        /// </param>
        /// <typeparam name="T">
        /// The type of the entity to be removed.
        /// </typeparam>
        void IGenericRepository.Remove<T>(T entity) where T : class
        {
            _context.Set<T>().Remove(entity);
        }

        /// <summary>
        /// Removes a range of entities from the database context.
        /// </summary>
        /// <param name="entities">
        /// The entities to be removed from the database.
        /// </param>
        /// <typeparam name="T">
        /// The type of the entities to be removed.
        /// </typeparam>
        void IGenericRepository.RemoveRange<T>(IEnumerable<T> entities) where T : class
        {
            _context.Set<T>().RemoveRange(entities);
        }
    }
}