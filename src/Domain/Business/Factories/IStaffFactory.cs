using Domain.Model.Shared;
using Domain.Model.Staff.Entities;
using Domain.Model.Staff.ValueObjects;

namespace Domain.Factories;

public interface IStaffFactory
{
    Staff NewStaff(StaffMemberId staffMemberId, Name name, Email email, PhoneNumber phoneNumber);
}