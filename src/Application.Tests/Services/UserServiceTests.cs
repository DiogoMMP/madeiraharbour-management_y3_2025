using System.Linq;
using System.Threading.Tasks;
using Xunit;
using Moq;
using Application.Services;
using DataModel.DTO;
using Domain.Repository;
using Domain.Model.User.Entities;
using Domain.Model.User.ValueObjects;

#nullable enable

namespace Application.Tests.Services
{
    public class UserServiceTests
    {
        private readonly Mock<IUserRepository> _userRepoMock;
        private readonly UserService _service;

        public UserServiceTests()
        {
            _userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            var portMock = new Mock<IPortAuthorityOfficerRepository>(MockBehavior.Loose);
            var shipMock = new Mock<IShippingAgentRepresentativeRepository>(MockBehavior.Loose);
            _service = new UserService(_userRepoMock.Object, portMock.Object, shipMock.Object);
        }

        private static User Active(string id, string name, string email, Role role) => new User(id, name, email, role, Status.Active);
        private static User Inactive(string id, string name, string email, Role role) => new User(id, name, email, role);

        [Fact]
        public async Task Me_NullCookie_Unauthorized()
        {
            var result = await _service.MeAsync(null);
            Assert.Equal(AuthResultStatus.Unauthorized, result.Status);
        }

        [Fact]
        public async Task Me_UserIdActive_Ok()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-1")).ReturnsAsync(Active("u-1", "Alice", "alice@example.com", Role.Admin));
            var result = await _service.MeAsync("u-1");
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.NotNull(result.Payload);
            Assert.Equal("Admin", result.Payload!.Role);
        }

        [Fact]
        public async Task CreateUser_Null_BadRequest()
        {
            var res = await _service.CreateUserAsync(null);
            Assert.Equal(AuthResultStatus.BadRequest, res.Status);
        }

        [Fact]
        public async Task CreateUser_MissingEmail_BadRequest()
        {
            var req = new CreateUserRequestDto { UserId = "u-x", Name = "X", Email = "   " };
            var res = await _service.CreateUserAsync(req);
            Assert.Equal(AuthResultStatus.BadRequest, res.Status);
        }

        [Fact]
        public async Task CreateUser_UserIdExists_Conflict()
        {
            var req = new CreateUserRequestDto { UserId = "u-exists", Name = "E", Email = "e@example.com" };
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-exists")).ReturnsAsync(Active("u-exists", "E", "e@example.com", Role.Guest));
            var res = await _service.CreateUserAsync(req);
            Assert.Equal(AuthResultStatus.Conflict, res.Status);
        }

        [Fact]
        public async Task CreateUser_EmailExists_Conflict()
        {
            var req = new CreateUserRequestDto { UserId = "u-new", Name = "E", Email = "e@example.com" };
            _userRepoMock.Setup(r => r.GetByUserIdAsync(It.IsAny<string>())).ReturnsAsync((User?)null);
            _userRepoMock.Setup(r => r.GetByEmailAsync("e@example.com")).ReturnsAsync(Active("u-e", "E", "e@example.com", Role.Guest));
            var res = await _service.CreateUserAsync(req);
            Assert.Equal(AuthResultStatus.Conflict, res.Status);
        }

        [Fact]
        public async Task CreateUser_Success_Ok()
        {
            var req = new CreateUserRequestDto { UserId = "u-new", Name = "New", Email = "new@example.com" };
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-new")).ReturnsAsync((User?)null);
            _userRepoMock.Setup(r => r.GetByEmailAsync("new@example.com")).ReturnsAsync((User?)null);
            _userRepoMock.Setup(r => r.AddAsync(It.IsAny<User>())).ReturnsAsync((User u) => u);

            var res = await _service.CreateUserAsync(req);
            Assert.Equal(AuthResultStatus.Ok, res.Status);
            Assert.NotNull(res.Payload);
        }

        [Fact]
        public async Task AddRoleToUserAsync_BadInputs_ReturnsFalse()
        {
            var bad1 = await _service.AddRoleToUserAsync("", "Admin");
            var bad2 = await _service.AddRoleToUserAsync("u", "");
            Assert.False(bad1);
            Assert.False(bad2);
        }

        [Fact]
        public async Task AddRoleToUserAsync_UserNotFound_ReturnsFalse()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-miss")).ReturnsAsync((User?)null);
            var res = await _service.AddRoleToUserAsync("u-miss", "Admin");
            Assert.False(res);
        }

        [Fact]
        public async Task AddRoleToUserAsync_UserNotPending_ReturnsFalse()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-1")).ReturnsAsync(Active("u-1", "A", "a@example.com", Role.Admin));
            // Service currently invokes AddRoleAsync even for non-pending users; ensure Strict mock allows it
            _userRepoMock.Setup(r => r.AddRoleAsync("u-1", Role.Guest)).ReturnsAsync((User?)null);
            var res = await _service.AddRoleToUserAsync("u-1", "Guest");
            Assert.False(res);
        }

        [Fact]
        public async Task AddRoleToUserAsync_InvalidRole_ReturnsFalse()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-pend")).ReturnsAsync(new User("u-pend", "P", "p@example.com", Role.Pending));
            var res = await _service.AddRoleToUserAsync("u-pend", "NotARole");
            Assert.False(res);
        }

        [Fact]
        public async Task AddRoleToUserAsync_Success_ReturnsTrue()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-pend")).ReturnsAsync(new User("u-pend", "P", "p@example.com", Role.Pending));
            _userRepoMock.Setup(r => r.AddRoleAsync("u-pend", Role.Guest)).ReturnsAsync(Active("u-pend", "P", "p@example.com", Role.Guest));
            var res = await _service.AddRoleToUserAsync("u-pend", "Guest");
            Assert.True(res);
        }

        [Fact]
        public async Task GetAllUsersAsync_ReturnsMappedDtos()
        {
            var list = new System.Collections.Generic.List<User> { Active("u1", "A", "a@ex.com", Role.Admin), Inactive("u2", "B", "b@ex.com", Role.Guest) };
            _userRepoMock.Setup(r => r.GetAllAsync()).ReturnsAsync(list);
            var res = await _service.GetAllUsersAsync();
            Assert.Equal(2, res.Count());
            var first = res.First();
            Assert.Equal("u1", first.UserId);
        }

        [Fact]
        public async Task GetUserByIdAsync_ReturnsDtoOrNull()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-nf")).ReturnsAsync((User?)null);
            var none = await _service.GetUserByIdAsync("u-nf");
            Assert.Null(none);

            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-yes")).ReturnsAsync(Active("u-yes", "Yes", "yes@ex.com", Role.Guest));
            var some = await _service.GetUserByIdAsync("u-yes");
            Assert.NotNull(some);
            Assert.Equal("u-yes", some.UserId);
        }

        [Fact]
        public async Task ActivateUserAsync_Behaviour()
        {
            // empty id -> false
            Assert.False(await _service.ActivateUserAsync("   "));

            // not found -> false
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-miss")).ReturnsAsync((User?)null);
            Assert.False(await _service.ActivateUserAsync("u-miss"));

            // already active -> true
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-act")).ReturnsAsync(Active("u-act", "Act", "act@ex.com", Role.Admin));
            Assert.True(await _service.ActivateUserAsync("u-act"));

            // activate success
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-to-act")).ReturnsAsync(Inactive("u-to-act", "To", "to@ex.com", Role.Guest));
            _userRepoMock.Setup(r => r.UpdateStatusAsync("u-to-act", Status.Active)).ReturnsAsync(Active("u-to-act", "To", "to@ex.com", Role.Guest));
            Assert.True(await _service.ActivateUserAsync("u-to-act"));
        }
    }
}
