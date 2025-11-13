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
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;

namespace IntegrationTests
{
    public class AuthControllerTests
    {
        // Helper small fake payload creation
        private Google.Apis.Auth.GoogleJsonWebSignature.Payload MakePayload(string sub, string email, bool emailVerified, string name = "Test User")
        {
            return new Google.Apis.Auth.GoogleJsonWebSignature.Payload
            {
                Subject = sub,
                Email = email,
                EmailVerified = emailVerified,
                Name = name,
                Locale = "en"
            };
        }

        // 1) existing external identity -> login
        [Fact]
        public async Task SignInWithGoogle_ExistingExternalIdentity_SignsInAndReturnsRole()
        {
            // Arrange
            var mockStaffRepo = new Mock<IStaffRepository>();
            var mockUserRepo = new Mock<Domain.Repository.IUserRepository>();
            var mockExtRepo = new Mock<ExternalIdentityRepository>();
            var mockDbContext = new Mock<DbContext>();

            var payload = MakePayload("google-sub-1", "user@example.com", true, "Alice");

            // Setup external identity find to return a mapping to userId 'u-1'
            mockExtRepo.Setup(r => r.FindAsync("google", "google-sub-1")).ReturnsAsync(new DataModel.Model.ExternalIdentityModel { Provider = "google", ProviderId = "google-sub-1", UserId = "u-1" });

            // Setup user repository to return a user with Role.Admin
            var user = new User("u-1", "Alice", "user@example.com", Domain.Model.User.ValueObjects.Role.Admin, Domain.Model.User.ValueObjects.Status.Active);
            mockUserRepo.Setup(r => r.GetByUserIdAsync("u-1")).ReturnsAsync(user);

            // Create controller instance overriding ValidateGooglePayloadAsync
            var controller = new TestableAuthController(mockStaffRepo.Object, mockUserRepo.Object, mockExtRepo.Object, mockDbContext.Object, payload);
            controller.ControllerContext = new ControllerContext();
            controller.ControllerContext.HttpContext = new DefaultHttpContext();

            // Act
            var result = await controller.SignInWithGoogle(new AuthController.GoogleSignInRequest { Credential = "dummy" });

            // Assert
            var ok = Assert.IsType<OkObjectResult>(result);
            var body = Assert.IsType<AuthController.UserResponse>(ok.Value);
            Assert.Equal("Admin", body.Role);
            Assert.True(body.IsActive);
        }

        // 2) local user exists and email verified -> auto-link and login
        [Fact]
        public async Task SignInWithGoogle_LocalUserEmailVerified_AutoLinksAndReturnsRole()
        {
            var mockStaffRepo = new Mock<IStaffRepository>();
            var mockUserRepo = new Mock<Domain.Repository.IUserRepository>();
            var mockExtRepo = new Mock<ExternalIdentityRepository>();
            var mockDbContext = new Mock<DbContext>();

            var payload = MakePayload("google-sub-2", "bob@example.com", true, "Bob");

            // No existing external identity
            mockExtRepo.Setup(r => r.FindAsync("google", "google-sub-2")).ReturnsAsync((DataModel.Model.ExternalIdentityModel?)null);

            // Local user exists by email
            var user = new User("u-2", "Bob", "bob@example.com", Domain.Model.User.ValueObjects.Role.User, Domain.Model.User.ValueObjects.Status.Active);
            mockUserRepo.Setup(r => r.GetByEmailAsync("bob@example.com")).ReturnsAsync(user);

            // Create controller
            var controller = new TestableAuthController(mockStaffRepo.Object, mockUserRepo.Object, mockExtRepo.Object, mockDbContext.Object, payload);
            controller.ControllerContext = new ControllerContext();
            controller.ControllerContext.HttpContext = new DefaultHttpContext();

            var result = await controller.SignInWithGoogle(new AuthController.GoogleSignInRequest { Credential = "dummy" });

            var ok = Assert.IsType<OkObjectResult>(result);
            var body = Assert.IsType<AuthController.UserResponse>(ok.Value);
            Assert.Equal("User", body.Role);
            Assert.True(body.IsActive);

            // verify that CreateAsync was called to link external identity
            mockExtRepo.Verify(r => r.CreateAsync(It.Is<DataModel.Model.ExternalIdentityModel>(e => e.Provider == "google" && e.ProviderId == "google-sub-2" && e.UserId == "u-2")), Times.Once);
        }

        // 3) no local user -> NotFound
        [Fact]
        public async Task SignInWithGoogle_NoLocalUser_ReturnsNotFound()
        {
            var mockStaffRepo = new Mock<IStaffRepository>();
            var mockUserRepo = new Mock<Domain.Repository.IUserRepository>();
            var mockExtRepo = new Mock<ExternalIdentityRepository>();
            var mockDbContext = new Mock<DbContext>();

            var payload = MakePayload("google-sub-3", "carol@example.com", true, "Carol");

            mockExtRepo.Setup(r => r.FindAsync("google", "google-sub-3")).ReturnsAsync((DataModel.Model.ExternalIdentityModel?)null);
            mockUserRepo.Setup(r => r.GetByEmailAsync("carol@example.com")).ReturnsAsync((User?)null);

            var controller = new TestableAuthController(mockStaffRepo.Object, mockUserRepo.Object, mockExtRepo.Object, mockDbContext.Object, payload);
            controller.ControllerContext = new ControllerContext();
            controller.ControllerContext.HttpContext = new DefaultHttpContext();

            var result = await controller.SignInWithGoogle(new AuthController.GoogleSignInRequest { Credential = "dummy" });

            var nf = Assert.IsType<NotFoundObjectResult>(result);
            var value = nf.Value as dynamic;
            Assert.Contains("must be created by an administrator", (string)value.Message);
        }

        // Helper testable controller that overrides ValidateGooglePayloadAsync
        class TestableAuthController : AuthController
        {
            private readonly Google.Apis.Auth.GoogleJsonWebSignature.Payload _payload;
            public TestableAuthController(IStaffRepository staffRepo, Domain.Repository.IUserRepository userRepo, ExternalIdentityRepository extRepo, DbContext dbContext, Google.Apis.Auth.GoogleJsonWebSignature.Payload payload)
                : base(new Microsoft.Extensions.Configuration.ConfigurationBuilder().Build(), staffRepo, userRepo, extRepo, dbContext)
            {
                _payload = payload;
            }

            protected override Task<Google.Apis.Auth.GoogleJsonWebSignature.Payload> ValidateGooglePayloadAsync(string credential)
            {
                return Task.FromResult(_payload);
            }
        }
    }
}

