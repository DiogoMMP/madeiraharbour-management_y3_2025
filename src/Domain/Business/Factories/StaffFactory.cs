using Domain.Model.Shared;
using Domain.Model.Staff.Entities;
using Domain.Model.Staff.ValueObjects;

namespace Domain.Factories;

/// <summary>
/// Factory class for creating Staff instances.
/// </summary>
public class StaffFactory : IStaffFactory
{
    /// <summary>
    /// Factory method to create a new Staff instance.
    /// </summary>
    /// <param name="staffMemberId">
    /// Represents the unique identifier for the Staff member.
    /// </param>
    /// <param name="name">
    /// Represents the name of the Staff member.
    /// </param>
    /// <param name="email">
    /// Represents the email of the Staff member.
    /// </param>
    /// <param name="phoneNumber">
    /// Represents the phone number of the Staff member.
    /// </param>
    /// <returns>
    /// Returns a new instance of the Staff class.
    /// </returns>
    public Staff NewStaff(StaffMemberId staffMemberId, Name name, Email email, PhoneNumber phoneNumber)
    {
        return new Staff(staffMemberId, name, email, phoneNumber);
    }
}