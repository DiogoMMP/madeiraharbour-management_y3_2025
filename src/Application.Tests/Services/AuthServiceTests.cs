using System.Threading.Tasks;
using Xunit;
using Moq;
using Application.Services;
using Domain.Repository;
using Domain.Model.User.Entities;
using Domain.Model.User.ValueObjects;
using DataModel.Model;
using DataModel.DTO;
using System.Collections.Generic;

namespace Application.Tests.Services
{
    public class AuthServiceTests
    {
        private readonly Mock<IUserRepository> _userRepoMock;
        private readonly InMemoryExternalRepo _externalRepo;
        private readonly AuthService _service;

        public AuthServiceTests()
        {
            // Minimal stub DbContext still required by AuthService constructor; reuse EF InMemory-less base.
            var emptyContext = new Microsoft.EntityFrameworkCore.DbContext(new Microsoft.EntityFrameworkCore.DbContextOptionsBuilder().Options);
            _userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            _externalRepo = new InMemoryExternalRepo();
            _service = new AuthService(_userRepoMock.Object, _externalRepo.ToEfAdapter(emptyContext), emptyContext);
        }

        private static GooglePayloadDto Payload(string sub, string email, bool verified, string name = null) => new GooglePayloadDto
        {
            Subject = sub,
            Email = email,
            EmailVerified = verified,
            Name = name ?? email,
            Locale = "en"
        };

        private static User Active(string id, string name, string email, Role role) => new User(id, name, email, role, Status.Active);
        private static User Inactive(string id, string name, string email, Role role) => new User(id, name, email, role);

        [Fact]
        public async Task SignIn_ExistingExternalIdentity_ActiveUser_Ok()
        {
            _externalRepo.Store.Add(new ExternalIdentityModel { Provider = "google", ProviderId = "sub-1", UserId = "u-1" });
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-1")).ReturnsAsync(Active("u-1", "Alice", "alice@example.com", Role.Admin));
            var result = await _service.SignInWithGoogleAsync(Payload("sub-1", "alice@example.com", true));
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.Equal("u-1", result.UserIdCookie);
            Assert.True(result.Payload != null && result.Payload.IsActive);
            Assert.Equal("Admin", result.Payload.Role);
        }

        [Fact]
        public async Task SignIn_ExistingExternalIdentity_InactiveUser_Unauthorized()
        {
            _externalRepo.Store.Add(new ExternalIdentityModel { Provider = "google", ProviderId = "sub-2", UserId = "u-2" });
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-2")).ReturnsAsync(Inactive("u-2", "Ina", "ina@example.com", Role.Admin));
            var result = await _service.SignInWithGoogleAsync(Payload("sub-2", "ina@example.com", true));
            Assert.Equal(AuthResultStatus.Unauthorized, result.Status);
        }

        [Fact]
        public async Task SignIn_EmailVerified_AutoLink_Ok()
        {
            _userRepoMock.Setup(r => r.GetByEmailAsync("bob@example.com")).ReturnsAsync(Active("u-3", "Bob", "bob@example.com", Role.LogisticsOperator));
            var result = await _service.SignInWithGoogleAsync(Payload("sub-3", "bob@example.com", true));
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.Equal("LogisticsOperator", result.Payload.Role);
            Assert.Contains(_externalRepo.Store, e => e.ProviderId == "sub-3" && e.UserId == "u-3");
        }

        [Fact]
        public async Task SignIn_EmailNotVerified_UnauthorizedSuggestLink()
        {
            _userRepoMock.Setup(r => r.GetByEmailAsync("carol@example.com")).ReturnsAsync(Active("u-4", "Carol", "carol@example.com", Role.PortAuthority));
            var result = await _service.SignInWithGoogleAsync(Payload("sub-4", "carol@example.com", false));
            Assert.Equal(AuthResultStatus.Unauthorized, result.Status);
            Assert.NotNull(result.Extra);
        }

        [Fact]
        public async Task SignIn_NoLocalUser_NotFound()
        {
            _userRepoMock.Setup(r => r.GetByEmailAsync("dave@example.com")).ReturnsAsync((User)null);
            var result = await _service.SignInWithGoogleAsync(Payload("sub-5", "dave@example.com", true));
            Assert.Equal(AuthResultStatus.NotFound, result.Status);
        }

        [Fact]
        public async Task Me_UserIdActive_Ok()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-6")).ReturnsAsync(Active("u-6", "May", "may@example.com", Role.Admin));
            var result = await _service.MeAsync("u-6");
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.Equal("Admin", result.Payload.Role);
        }

        [Fact]
        public async Task Me_EmailInactive_Unauthorized()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("zed@example.com")).ReturnsAsync((User)null);
            _userRepoMock.Setup(r => r.GetByEmailAsync("zed@example.com")).ReturnsAsync(Inactive("u-7", "Zed", "zed@example.com", Role.Guest));
            var result = await _service.MeAsync("zed@example.com");
            Assert.Equal(AuthResultStatus.Unauthorized, result.Status);
        }

        [Fact]
        public async Task CreateUser_DuplicateEmail_Conflict()
        {
            _userRepoMock.Setup(r => r.GetByEmailAsync("dup@example.com")).ReturnsAsync(Active("u-dup", "Dup", "dup@example.com", Role.Guest));
            var result = await _service.CreateUserAsync(new CreateUserRequestDto { Email = "dup@example.com", Name = "Dup" });
            Assert.Equal(AuthResultStatus.Conflict, result.Status);
        }

        [Fact]
        public async Task CreateUser_MissingEmail_BadRequest()
        {
            var result = await _service.CreateUserAsync(new CreateUserRequestDto { Email = "", Name = "X" });
            Assert.Equal(AuthResultStatus.BadRequest, result.Status);
        }

        [Fact]
        public async Task CreateUser_Success_PendingInactive()
        {
            _userRepoMock.Setup(r => r.GetByEmailAsync("new@example.com")).ReturnsAsync((User)null);
            _userRepoMock.Setup(r => r.GetByUserIdAsync(It.IsAny<string>())).ReturnsAsync((User)null);
            _userRepoMock.Setup(r => r.AddAsync(It.IsAny<User>())).ReturnsAsync((User u) => u);
            var result = await _service.CreateUserAsync(new CreateUserRequestDto { Email = "new@example.com", Name = "New" });
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.False(result.Payload.IsActive);
            Assert.Equal("Pending", result.Payload.Role);
        }

        [Fact]
        public async Task LinkExternal_UserNotFound_NotFound()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-X")).ReturnsAsync((User)null);
            var result = await _service.LinkExternalAsync(new LinkExternalRequestDto { UserId = "u-X", Provider = "google", ProviderId = "sub-X" });
            Assert.Equal(AuthResultStatus.NotFound, result.Status);
        }

        [Fact]
        public async Task LinkExternal_Success_Ok()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-link")).ReturnsAsync(Active("u-link", "Link", "link@example.com", Role.Admin));
            var result = await _service.LinkExternalAsync(new LinkExternalRequestDto { UserId = "u-link", Provider = "google", ProviderId = "sub-link" });
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.Contains(_externalRepo.Store, e => e.ProviderId == "sub-link" && e.UserId == "u-link");
        }

        [Fact]
        public async Task LinkExternal_Duplicate_Conflict()
        {
            _externalRepo.Store.Add(new ExternalIdentityModel { Provider = "google", ProviderId = "sub-dup", UserId = "u-dup" });
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-dup")).ReturnsAsync(Active("u-dup", "Dup", "dup@example.com", Role.Admin));
            var result = await _service.LinkExternalAsync(new LinkExternalRequestDto { UserId = "u-dup", Provider = "google", ProviderId = "sub-dup" });
            Assert.Equal(AuthResultStatus.Conflict, result.Status);
        }

        private class InMemoryExternalRepo {
            public List<ExternalIdentityModel> Store { get; } = new List<ExternalIdentityModel>();
            public DataModel.Repository.ExternalIdentityRepository ToEfAdapter(Microsoft.EntityFrameworkCore.DbContext ctx) {
                // Push current store into context set if possible
                foreach (var m in Store) { ctx.Set<ExternalIdentityModel>().Add(m); }
                return new DataModel.Repository.ExternalIdentityRepository(ctx);
            }
        }
    }
}
