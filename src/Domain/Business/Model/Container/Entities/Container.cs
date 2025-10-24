using System.ComponentModel.DataAnnotations;
using Domain.Model.Container.ValueObjects;
using Domain.Model.Shared;

namespace Domain.Model.Container.Entities;

/// <summary>
/// Represents a shipping container
/// </summary>
public class Container
{
    /// <summary>
    /// ORM internal identifier
    /// </summary>
    private long Id { get; set; }

    /// <summary>
    /// Container identifier
    /// </summary>
    [Key]
    public ContainerId ContainerId { get; private set; }

    /// <summary>
    /// Quantity of cargo units in the container
    /// </summary>
    public Cargo Cargo { get; private set; }

    /// <summary>
    /// Type of cargo in the container
    /// </summary>
    public CargoType CargoType { get; private set; }

    /// <summary>
    /// Description of the container
    /// </summary>
    public Description Description { get; private set; }

    /// <summary>
    /// Row where the container is located
    /// </summary>
    public Rows Row { get; private set; }

    /// <summary>
    /// Bay where the container is located
    /// </summary>
    public Bays Bay { get; private set; }

    /// <summary>
    /// Tier where the container is located
    /// </summary>
    public Tiers Tier { get; private set; }

    /// <summary>
    /// Size of the container
    /// </summary>
    public Size Size { get; private set; }

    /// <summary>
    /// Private constructor for ORM
    /// </summary>
    private Container()
    {
        // For ORM - initialize non-nullable properties to satisfy nullable analysis
        ContainerId = null!;
        Cargo = null!;
        CargoType = default!;
        Description = null!;
        Row = null!;
        Bay = null!;
        Tier = null!;
        Size = null!;
    }

    /// <summary>
    /// Constructor for Container
    /// </summary>
    /// <param name="containerId">
    /// The container identifier
    /// </param>
    /// <param name="cargo">
    /// The quantity of cargo units in the container
    /// </param>
    /// <param name="cargoType">
    /// The type of cargo in the container
    /// </param>
    /// <param name="description">
    /// The description of the container
    /// </param>
    /// <param name="row">
    /// The row where the container is located
    /// </param>
    /// <param name="bay">
    /// The bay where the container is located
    /// </param>
    /// <param name="tier">
    /// The tier where the container is located
    /// </param>
    /// <param name="size">
    /// The size of the container
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown when any required argument is null
    /// </exception>
    public Container(
        ContainerId containerId,
        Cargo cargo,
        CargoType cargoType,
        Description description,
        Rows row,
        Bays bay,
        Tiers tier,
        Size size)
    {
        if (containerId == null) throw new ArgumentNullException(nameof(containerId));
        if (cargo == null) throw new ArgumentNullException(nameof(cargo));
        if (description == null) throw new ArgumentNullException(nameof(description));
        if (size == null) throw new ArgumentNullException(nameof(size));

        ContainerId = containerId;
        CargoType = cargoType;
        Description = description;
        Row = row;
        Bay = bay;
        Tier = tier;
        Size = size;

        // validate cargo fits the container capacity
        cargo.EnsureFits(size.teuValue);
        Cargo = cargo;
    }

    /// <summary>
    /// Updates the cargo in the container, ensuring it fits within capacity.
    /// </summary>
    /// <param name="newCargo">
    /// The new cargo to set
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown when newCargo is null
    /// </exception>
    private void UpdateCargo(Cargo newCargo)
    {
        if (newCargo == null) throw new ArgumentNullException(nameof(newCargo));
        newCargo.EnsureFits(Size.teuValue);
        Cargo = newCargo;
    }

    /// <summary>
    /// Attempts to update the cargo in the container, returning false and an error message if it doesn't fit.
    /// </summary>
    /// <param name="newCargo">
    /// The new cargo to set
    /// </param>
    /// <param name="error">
    /// The error message if the update fails
    /// </param>
    /// <returns>
    /// True if the update succeeded; false otherwise
    /// </returns>
    public bool TryUpdateCargo(Cargo newCargo, out string? error)
    {
        error = null;
        try
        {
            UpdateCargo(newCargo);
            return true;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return false;
        }
    }
    /// <summary>
    /// Adds additional cargo to this container, ensuring capacity is not exceeded.
    /// </summary>
    /// <param name="additional">
    /// The additional cargo to add
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown when additional is null
    /// </exception>
    private void AddCargo(Cargo additional)
    {
        if (additional == null) throw new ArgumentNullException(nameof(additional));
        Cargo = Cargo.AddWithCapacity(additional, Size.teuValue);
    }

    /// <summary>
    /// Attempts to add additional cargo to this container, returning false and an error message if capacity is exceeded.
    /// </summary>
    /// <param name="additional">
    /// The additional cargo to add
    /// </param>
    /// <param name="error">
    /// The error message if the addition fails
    /// </param>
    /// <returns>
    /// True if the addition succeeded; false otherwise
    /// </returns>
    public bool TryAddCargo(Cargo additional, out string? error)
    {
        error = null;
        try
        {
            AddCargo(additional);
            return true;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return false;
        }
    }
    
    /// <summary>
    /// Removes cargo from the container
    /// </summary>
    /// <param name="toRemove">
    /// The cargo to remove
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown when toRemove is null
    /// </exception>
    private void RemoveCargo(Cargo toRemove)
    {
        if (toRemove == null) throw new ArgumentNullException(nameof(toRemove));
        Cargo = Cargo.Remove(toRemove);
    }
    
    
    /// <summary>
    /// Attempts to remove cargo from the container, returning false and an error message if removal fails.
    /// </summary>
    /// <param name="toRemove">
    /// The cargo to remove
    /// </param>
    /// <param name="error">
    /// The error message if the removal fails
    /// </param>
    /// <returns>
    /// True if the removal succeeded; false otherwise
    /// </returns>
    public bool TryRemoveCargo(Cargo toRemove, out string? error)
    {
        error = null;
        try
        {
            RemoveCargo(toRemove);
            return true;
        }
        catch (Exception ex)
        {
            error = ex.Message;
            return false;
        }
    }

    /// <summary>
    /// Update the location of the container
    /// </summary>
    /// <param name="newRow">
    /// The new row
    /// </param>
    /// <param name="newBay">
    /// The new bay
    /// </param>
    /// <param name="newTier">
    /// The new tier
    /// </param>
    public void UpdateLocation(Rows newRow, Bays newBay, Tiers newTier)
    {
        Row = newRow;
        Bay = newBay;
        Tier = newTier;
    }

    /// <summary>
    /// Update the description of the container
    /// </summary>
    /// <param name="newDescription">
    /// The new description
    /// </param>
    public void UpdateDescription(Description newDescription)
    {
        Description = newDescription;
    }

    /// <summary>
    /// Update the cargo type of the container
    /// </summary>
    /// <param name="newCargoType">
    /// The new cargo type
    /// </param>
    public void UpdateCargoType(CargoType newCargoType)
    {
        CargoType = newCargoType;
    }

    /// <summary>
    /// Get the cargo quantity of the container
    /// </summary>
    /// <returns>
    /// The cargo quantity
    /// </returns>
    public Cargo GetCargo()
    {
        return Cargo;
    }

    /// <summary>
    /// Get the row of the container
    /// </summary>
    /// <returns>
    /// The row
    /// </returns>
    public Rows GetRow()
    {
        return Row;
    }

    /// <summary>
    /// Get the bay of the container
    /// </summary>
    /// <returns>
    /// The bay
    /// </returns>
    public Bays GetBay()
    {
        return Bay;
    }

    /// <summary>
    /// Get the tier of the container
    /// </summary>
    /// <returns>
    /// The tier
    /// </returns>
    public Tiers GetTier()
    {
        return Tier;
    }

    /// <summary>
    /// Get the size of the container
    /// </summary>
    /// <returns>
    /// The size
    /// </returns>
    public Size GetSize()
    {
        return Size;
    }

    /// <summary>
    /// Get the description of the container
    /// </summary>
    /// <returns>
    /// The description
    /// </returns>
    public Description GetDescription()
    {
        return Description;
    }

    /// <summary>
    /// Get the cargo type of the container
    /// </summary>
    /// <returns>
    /// The cargo type
    /// </returns>
    public CargoType GetCargoType()
    {
        return CargoType;
    }

    /// <summary>
    /// Get the container identifier
    /// </summary>
    /// <returns>
    /// The container identifier
    /// </returns>
    public ContainerId GetContainerId()
    {
        return ContainerId;
    }
    
    /// <summary>
    /// Returns the container TEU capacity as an integer.
    /// </summary>
    public int GetCapacityTeu() => Size.teuValue;

    /// <summary>
    /// Returns a human-friendly identifier for the container.
    /// </summary>
    public override string ToString() => ContainerId.ToString();
}