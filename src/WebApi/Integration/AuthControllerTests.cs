using System.Threading.Tasks;
using Xunit;
using Moq;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Domain.Repository;
using DataModel.Repository;
using Domain.Model.User.Entities;
using Api.routes;
using Google.Apis.Auth;
using DataModel.DTO;
using Microsoft.EntityFrameworkCore;
using Application.Services;
using Microsoft.Extensions.Configuration;
using DataModel.Model; // added for ExternalIdentityModel

namespace IntegrationTests
{
    public class AuthControllerTests
    {
        // Helper small fake payload creation
        private GoogleJsonWebSignature.Payload MakePayload(string sub, string email, bool emailVerified, string name = "Test User")
        {
            return new GoogleJsonWebSignature.Payload
            {
                Subject = sub,
                Email = email,
                EmailVerified = emailVerified,
                Name = name,
                Locale = "en"
            };
        }

        private static DatabaseContext NewInMemoryDb()
        {
            var options = new DbContextOptionsBuilder<DatabaseContext>()
                .UseInMemoryDatabase(databaseName: System.Guid.NewGuid().ToString())
                .Options;
            var config = new ConfigurationBuilder().Build();
            return new DatabaseContext(options, config);
        }

        // 1) existing external identity -> login
        [Fact]
        public async Task SignInWithGoogle_ExistingExternalIdentity_SignsInAndReturnsRole()
        {
            // Arrange
            var mockUserRepo = new Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);

            // seed existing external identity mapping
            db.Set<ExternalIdentityModel>().Add(new ExternalIdentityModel { Provider = "google", ProviderId = "google-sub-1", UserId = "u-1" });
            db.SaveChanges();

            var payload = MakePayload("google-sub-1", "user@example.com", true, "Alice");

            // Setup user repository to return a user with Role.Admin
            var user = new User("u-1", "Alice", "user@example.com", Domain.Model.User.ValueObjects.Role.Admin, Domain.Model.User.ValueObjects.Status.Active);
            mockUserRepo.Setup(r => r.GetByUserIdAsync("u-1")).ReturnsAsync(user);

            // Build service with real repo + in-memory db
            var service = new AuthService(mockUserRepo.Object, extRepo, db);

            // Create controller instance overriding ValidateGooglePayloadAsync
            var config = new ConfigurationBuilder().Build();
            var controller = new TestableAuthController(service, config, payload)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            // Act
            var result = await controller.SignInWithGoogle(new GoogleSignInRequestDto { Credential = "dummy" });

            // Assert
            var ok = Assert.IsType<OkObjectResult>(result);
            var body = Assert.IsType<UserResponseDto>(ok.Value);
            Assert.Equal("Admin", body.Role);
            Assert.True(body.IsActive);
        }

        // 2) local user exists and email verified -> auto-link and login
        [Fact]
        public async Task SignInWithGoogle_LocalUserEmailVerified_AutoLinksAndReturnsRole()
        {
            var mockUserRepo = new Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);

            var payload = MakePayload("google-sub-2", "bob@example.com", true, "Bob");

            // Local user exists by email
            var user = new User("u-2", "Bob", "bob@example.com", Domain.Model.User.ValueObjects.Role.LogisticsOperator, Domain.Model.User.ValueObjects.Status.Active);
            mockUserRepo.Setup(r => r.GetByEmailAsync("bob@example.com")).ReturnsAsync(user);

            var service = new AuthService(mockUserRepo.Object, extRepo, db);
            var config = new ConfigurationBuilder().Build();
            var controller = new TestableAuthController(service, config, payload)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var result = await controller.SignInWithGoogle(new GoogleSignInRequestDto { Credential = "dummy" });

            var ok = Assert.IsType<OkObjectResult>(result);
            var body = Assert.IsType<UserResponseDto>(ok.Value);
            Assert.Equal("LogisticsOperator", body.Role);
            Assert.True(body.IsActive);

            // verify that an external identity was created and linked
            var created = await db.Set<ExternalIdentityModel>().FirstOrDefaultAsync(e => e.Provider == "google" && e.ProviderId == "google-sub-2");
            Assert.NotNull(created);
            Assert.Equal("u-2", created!.UserId);
        }

        // 3) no local user -> NotFound
        [Fact]
        public async Task SignInWithGoogle_NoLocalUser_ReturnsNotFound()
        {
            var mockUserRepo = new Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);

            var payload = MakePayload("google-sub-3", "carol@example.com", true, "Carol");

            // no user by email
            mockUserRepo.Setup(r => r.GetByEmailAsync("carol@example.com")).ReturnsAsync((User?)null);

            var service = new AuthService(mockUserRepo.Object, extRepo, db);
            var config = new ConfigurationBuilder().Build();
            var controller = new TestableAuthController(service, config, payload)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var result = await controller.SignInWithGoogle(new GoogleSignInRequestDto { Credential = "dummy" });

            Assert.IsType<NotFoundObjectResult>(result);
        }

        // Helper testable controller that overrides ValidateGooglePayloadAsync
        class TestableAuthController : AuthController
        {
            private readonly GoogleJsonWebSignature.Payload _payload;
            public TestableAuthController(AuthService service, IConfiguration configuration, GoogleJsonWebSignature.Payload payload)
                : base(service, configuration)
            {
                _payload = payload;
            }

            protected override Task<GoogleJsonWebSignature.Payload> ValidateGooglePayloadAsync(string credential)
            {
                return Task.FromResult(_payload);
            }
        }
    }
}
