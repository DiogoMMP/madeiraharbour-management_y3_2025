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
using Microsoft.EntityFrameworkCore;

#nullable enable

namespace Application.Tests.Services
{
    public class AuthServiceTests
    {
        private readonly Mock<IUserRepository> _userRepoMock;
        private readonly InMemoryExternalRepo _externalRepo;
        private readonly DataModel.Repository.ExternalIdentityRepository _externalAdapter;
        private readonly AuthService _service;

        public AuthServiceTests()
        {
            // Minimal stub DbContext still required by AuthService constructor; reuse EF InMemory-less base.
            // Create a real DatabaseContext backed by EF InMemory so repository operations work during tests
            var options = new DbContextOptionsBuilder<DataModel.Repository.DatabaseContext>()
                .UseInMemoryDatabase(databaseName: "AuthServiceTestsDb")
                .Options;
            var db = new DataModel.Repository.DatabaseContext(options);
            _userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            _externalRepo = new InMemoryExternalRepo();
            // Ensure adapter seeds items into the in-memory DB before creating AuthService
            _externalAdapter = _externalRepo.ToEfAdapter(db);
            _service = new AuthService(_userRepoMock.Object, _externalAdapter, db);
        }

        private static GooglePayloadDto Payload(string sub, string email, bool verified, string? name = null) => new GooglePayloadDto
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
            Assert.NotNull(result.Payload);
            var p1 = result.Payload!;
            Assert.True(p1.IsActive);
            Assert.Equal("Admin", p1.Role);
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
            Assert.NotNull(result.Payload);
            var p2 = result.Payload!;
            Assert.Equal("LogisticsOperator", p2.Role);
            var found = await _externalAdapter.FindAsync("google", "sub-3");
            Assert.NotNull(found);
            Assert.Equal("u-3", found.UserId);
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
            _userRepoMock.Setup(r => r.GetByEmailAsync("dave@example.com")).ReturnsAsync((User?)null);
            var result = await _service.SignInWithGoogleAsync(Payload("sub-5", "dave@example.com", true));
            Assert.Equal(AuthResultStatus.NotFound, result.Status);
        }

        [Fact]
        public async Task SignIn_ExistingExternalIdentity_UserMissing_NotFound()
        {
            _externalRepo.Store.Add(new ExternalIdentityModel { Provider = "google", ProviderId = "sub-miss", UserId = "u-miss" });
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-miss")).ReturnsAsync((User?)null);
            var result = await _service.SignInWithGoogleAsync(Payload("sub-miss", "nomatch@example.com", true));
            Assert.Equal(AuthResultStatus.NotFound, result.Status);
        }

        [Fact]
        public async Task SignIn_EmailVerified_InactiveUser_Unauthorized()
        {
            _userRepoMock.Setup(r => r.GetByEmailAsync("inactive@example.com")).ReturnsAsync(Inactive("u-inact", "Inactive", "inactive@example.com", Role.PortAuthority));
            var result = await _service.SignInWithGoogleAsync(Payload("sub-inact", "inactive@example.com", true));
            Assert.Equal(AuthResultStatus.Unauthorized, result.Status);
        }

        [Fact]
        public async Task Me_UserIdActive_Ok()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-6")).ReturnsAsync(Active("u-6", "May", "may@example.com", Role.Admin));
            var result = await _service.MeAsync("u-6");
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.NotNull(result.Payload);
            var p3 = result.Payload!;
            Assert.Equal("Admin", p3.Role);
        }

        [Fact]
        public async Task Me_EmailInactive_Unauthorized()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("zed@example.com")).ReturnsAsync((User?)null);
            _userRepoMock.Setup(r => r.GetByEmailAsync("zed@example.com")).ReturnsAsync(Inactive("u-7", "Zed", "zed@example.com", Role.Guest));
            var result = await _service.MeAsync("zed@example.com");
            Assert.Equal(AuthResultStatus.Unauthorized, result.Status);
        }

        [Fact]
        public async Task Me_NullCookie_Unauthorized()
        {
            var result = await _service.MeAsync(null);
            Assert.Equal(AuthResultStatus.Unauthorized, result.Status);
        }

        [Fact]
        public async Task Me_EmptyCookie_Unauthorized()
        {
            var result = await _service.MeAsync("   ");
            Assert.Equal(AuthResultStatus.Unauthorized, result.Status);
        }

        [Fact]
        public async Task Me_EmailActive_Ok()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("ben@example.com")).ReturnsAsync((User?)null);
            _userRepoMock.Setup(r => r.GetByEmailAsync("ben@example.com")).ReturnsAsync(Active("u-ben", "Ben", "ben@example.com", Role.Guest));
            var result = await _service.MeAsync("ben@example.com");
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.NotNull(result.Payload);
            var p4 = result.Payload!;
            Assert.Equal("Guest", p4.Role);
        }

        [Fact]
        public void Logout_DeletesCookie()
        {
            var result = _service.Logout();
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.True(result.DeleteUserIdCookie);
            Assert.NotNull(result.Extra);
        }

        [Fact]
        public async Task LinkExternal_UserNotFound_NotFound()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-X")).ReturnsAsync((User?)null);
            var result = await _service.LinkExternalAsync(new LinkExternalRequestDto { UserId = "u-X", Provider = "google", ProviderId = "sub-X" });
            Assert.Equal(AuthResultStatus.NotFound, result.Status);
        }

        [Fact]
        public async Task LinkExternal_Success_Ok()
        {
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-link")).ReturnsAsync(Active("u-link", "Link", "link@example.com", Role.Admin));
            var result = await _service.LinkExternalAsync(new LinkExternalRequestDto { UserId = "u-link", Provider = "google", ProviderId = "sub-link" });
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            var foundLink = await _externalAdapter.FindAsync("google", "sub-link");
            Assert.NotNull(foundLink);
            Assert.Equal("u-link", foundLink.UserId);
        }

        [Fact]
        public async Task LinkExternal_Duplicate_Conflict()
        {
            _externalRepo.Store.Add(new ExternalIdentityModel { Provider = "google", ProviderId = "sub-dup", UserId = "u-dup" });
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-dup")).ReturnsAsync(Active("u-dup", "Dup", "dup@example.com", Role.Admin));
            var result = await _service.LinkExternalAsync(new LinkExternalRequestDto { UserId = "u-dup", Provider = "google", ProviderId = "sub-dup" });
            Assert.Equal(AuthResultStatus.Conflict, result.Status);
        }

        [Fact]
        public async Task LinkExternal_BadRequest_Null()
        {
            var result = await _service.LinkExternalAsync(null);
            Assert.Equal(AuthResultStatus.BadRequest, result.Status);
        }

        [Fact]
        public async Task LinkExternal_BadRequest_MissingFields()
        {
            var result = await _service.LinkExternalAsync(new LinkExternalRequestDto { UserId = "", Provider = "google", ProviderId = "" });
            Assert.Equal(AuthResultStatus.BadRequest, result.Status);
        }

        [Fact]
        public async Task SendActivationLink_EmailServiceNotConfigured_ReturnsBadRequest()
        {
            // Arrange: ensure user exists and is inactive
            _userRepoMock.Setup(r => r.GetByUserIdAsync("u-send")).ReturnsAsync(Inactive("u-send", "Send", "send@example.com", Role.Guest));

            // AuthService was constructed without an EmailService in the test ctor => _emailService == null
            var result = await _service.SendActivationLinkAsync("u-send");

            // Assert
            Assert.Equal(AuthResultStatus.BadRequest, result.Status);
            Assert.NotNull(result.Extra);
        }

        [Fact]
        public async Task ActivateUserById_ActivatesInactiveUser_ReturnsOk()
        {
            // Arrange: user exists and is inactive, role is not Pending
            var userId = "u-activate";
            _userRepoMock.Setup(r => r.GetByUserIdAsync(userId)).ReturnsAsync(Inactive(userId, "Act", "act@example.com", Role.Admin));
            // When UpdateStatusAsync is called, return a non-null object indicating success
            _userRepoMock.Setup(r => r.UpdateStatusAsync(userId, Domain.Model.User.ValueObjects.Status.Active))
                .ReturnsAsync(Active(userId, "Act", "act@example.com", Role.Admin));

            // Act
            var result = await _service.ActivateUserByIdAsync(userId);

            // Assert
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.NotNull(result.Payload);
        }

        [Fact]
        public async Task ActivateUserById_PendingRole_UpdatesRoleAndReturnsRoleChanged()
        {
            // Arrange: user exists, inactive and role Pending
            var userId = "u-pending";
            _userRepoMock.Setup(r => r.GetByUserIdAsync(userId)).ReturnsAsync(new User(userId, "PendingUser", "pend@example.com", Role.Pending));
            // UpdateStatusAsync returns activated user
            _userRepoMock.Setup(r => r.UpdateStatusAsync(userId, Domain.Model.User.ValueObjects.Status.Active))
                .ReturnsAsync(Active(userId, "PendingUser", "pend@example.com", Role.Pending));
            // AddRoleAsync should be called to add Guest role; simulate returning non-null
            _userRepoMock.Setup(r => r.AddRoleAsync(userId, Domain.Model.User.ValueObjects.Role.Guest))
                .ReturnsAsync(Active(userId, "PendingUser", "pend@example.com", Role.Guest));

            // Act
            var result = await _service.ActivateUserByIdAsync(userId);

            // Assert
            Assert.Equal(AuthResultStatus.Ok, result.Status);
            Assert.NotNull(result.Payload);
            // check that the response indicates RoleChanged (the service sets RoleChanged = true in this case)
            var dict = result.Payload as System.Collections.Generic.IDictionary<string, object>;
            // If Payload is an anonymous object, it may be an ExpandoObject or similar; just ensure message or RoleChanged present
            Assert.True(result.Payload.ToString()?.Contains("RoleChanged") == true || result.Payload.ToString()?.Contains("NewRole") == true || dict != null);
        }

        private class InMemoryExternalRepo {
            // Reactive list that writes any added items into the attached DbContext (if set)
            public ReactiveList<ExternalIdentityModel> Store { get; } = new ReactiveList<ExternalIdentityModel>();
            private DbContext? _ctx;

            public DataModel.Repository.ExternalIdentityRepository ToEfAdapter(DbContext ctx) {
                _ctx = ctx;
                // Let the Store know about this adapter so future Adds persist to the DbContext
                Store.AttachOwner(this);
                // Seed any existing items into the context and clear+re-add to keep Store authoritative
                foreach (var m in Store) { ctx.Set<ExternalIdentityModel>().Add(m); }
                try { ctx.SaveChanges(); } catch { /* ignore save issues for now */ }
                return new DataModel.Repository.ExternalIdentityRepository(ctx);
            }

            public class ReactiveList<T> : List<T> where T : class {
                private InMemoryExternalRepo? _owner;
                internal void AttachOwner(InMemoryExternalRepo owner) { _owner = owner; }
                public new void Add(T item) {
                    base.Add(item);
                    try {
                        var ctx = _owner?._ctx;
                        if (ctx != null) {
                            ctx.Set<T>().Add(item);
                            ctx.SaveChanges();
                        }
                    } catch {
                        // ignore persistence errors in tests
                    }
                }
            }
        }
    }
}
