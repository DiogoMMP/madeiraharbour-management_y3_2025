using Domain.Model.User.Entities;
using DataModel.Model;
using Domain.Model.User.ValueObjects;

namespace DataModel.Mapper
{
    public class UserMapper
    {
        public User? ToDomain(UserModel? model)
        {
            if (model == null) return null;

            // Parse role string to enum; default to Guest on failure
            Role roleEnum = Role.Guest;
            if (!string.IsNullOrWhiteSpace(model.Role))
            {
                try
                {
                    roleEnum = (Role)System.Enum.Parse(typeof(Role), model.Role, true);
                }
                catch
                {
                    roleEnum = Role.Guest;
                }
            }

            // Parse status string to enum; default to Inactive on failure
            Status statusEnum = Status.Inactive;
            if (!string.IsNullOrWhiteSpace(model.Status))
            {
                try
                {
                    statusEnum = (Status)System.Enum.Parse(typeof(Status), model.Status, true);
                }
                catch
                {
                    statusEnum = Status.Inactive;
                }
            }

            return new User(model.UserId ?? string.Empty, model.Name ?? string.Empty, model.Email ?? string.Empty, roleEnum, statusEnum, model.PictureUrl, model.PictureOptOut);
        }

        public UserModel ToModel(User domain)
        {
            var m = new UserModel();
            m.UserId = domain.GetUserId();
            m.Name = domain.GetName();
            m.Email = domain.GetEmail();
            m.Role = domain.GetRole().ToString();
            m.Status = domain.GetStatus().ToString();
            m.PictureUrl = domain.GetPictureUrl();
            m.PictureOptOut = domain.GetPictureOptOut();
            return m;
        }
    }
}
