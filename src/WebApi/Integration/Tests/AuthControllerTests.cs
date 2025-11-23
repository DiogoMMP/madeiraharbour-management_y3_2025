using Xunit;
using Moq;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using DataModel.Repository;
using Domain.Model.User.Entities;
using Api.routes;
using Google.Apis.Auth;
using DataModel.DTO;
using Microsoft.EntityFrameworkCore;
using Application.Services;
using Microsoft.Extensions.Configuration;
using DataModel.Model; 
using System.Text;
using System.Security.Claims;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using Microsoft.Extensions.Hosting;

namespace IntegrationTests.Tests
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
                .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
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
            Assert.Equal("u-2", created.UserId);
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

        // 4) Activate user - valid token -> success and cookie set
        [Fact]
        public async Task ActivateUser_ValidToken_RedirectsSuccessAndSetsCookie()
        {
            // Arrange
            var mockUserRepo = new Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);

            var userId = "u-activate";
            var inactiveUser = new User(userId, "Act", "act@example.com", Domain.Model.User.ValueObjects.Role.Guest, Domain.Model.User.ValueObjects.Status.Inactive);
            var activeUser = new User(userId, "Act", "act@example.com", Domain.Model.User.ValueObjects.Role.Guest, Domain.Model.User.ValueObjects.Status.Active);

            mockUserRepo.Setup(r => r.GetByUserIdAsync(userId)).ReturnsAsync(inactiveUser);
            mockUserRepo.Setup(r => r.UpdateStatusAsync(userId, Domain.Model.User.ValueObjects.Status.Active)).ReturnsAsync(activeUser);

            var service = new AuthService(mockUserRepo.Object, extRepo, db);

            var secret = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
            var config = new ConfigurationBuilder().AddInMemoryCollection(new System.Collections.Generic.Dictionary<string, string?>
            {
                { "ActivationToken:Secret", secret },
                { "Frontend:BaseUrl", "http://localhost:4200" },
                { "Auth:CookieExpirationDays", "7" }
            }).Build();

            var controller = new AuthController(service, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            // create JWT token with userId claim
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
            var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
            var handler = new JwtSecurityTokenHandler();
            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(new[] { new Claim("userId", userId) }),
                Expires = DateTime.UtcNow.AddMinutes(5),
                SigningCredentials = creds
            };
            var token = handler.CreateToken(tokenDescriptor);
            var tokenStr = handler.WriteToken(token);

            // Act
            var result = await controller.ActivateUser(tokenStr);

            // Assert
            var redirect = Assert.IsType<RedirectResult>(result);
            Assert.Contains("/activation?status=success", redirect.Url);

            // Cookie should be set in response headers
            var setCookie = controller.HttpContext.Response.Headers["Set-Cookie"].ToString();
            Assert.Contains("user-id=", setCookie);
        }

        // 5) Activate user - invalid token -> redirect failed
        [Fact]
        public async Task ActivateUser_InvalidToken_RedirectsFailed()
        {
            var mockUserRepo = new Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);
            var service = new AuthService(mockUserRepo.Object, extRepo, db);

            var secret = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";
            var config = new ConfigurationBuilder().AddInMemoryCollection(new System.Collections.Generic.Dictionary<string, string?>
            {
                { "ActivationToken:Secret", secret },
                { "Frontend:BaseUrl", "http://localhost:4200" }
            }).Build();

            var controller = new AuthController(service, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            // Act with an invalid token string
            var result = await controller.ActivateUser("this-is-not-a-valid-jwt");

            // Assert
            var redirect = Assert.IsType<RedirectResult>(result);
            Assert.Contains("/activation?status=failed", redirect.Url);
        }

        // Additional tests added to the same AuthControllerTests class (previously in a separate file)
        [Fact]
        public async Task Me_NoCookie_ReturnsUnauthorized()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);
            var service = new AuthService(mockUserRepo.Object, extRepo, db);
            var config = new ConfigurationBuilder().Build();

            var controller = new AuthController(service, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var result = await controller.Me();
            Assert.IsType<UnauthorizedResult>(result);
        }

        [Fact]
        public async Task Me_WithCookie_ReturnsOk()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);

            mockUserRepo.Setup(r => r.GetByUserIdAsync("u-1")).ReturnsAsync(new User("u-1", "U1", "u1@ex.com", Domain.Model.User.ValueObjects.Role.Admin, Domain.Model.User.ValueObjects.Status.Active));
            var service = new AuthService(mockUserRepo.Object, extRepo, db);
            var config = new ConfigurationBuilder().Build();

            var controller = new AuthController(service, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            controller.HttpContext.Request.Headers["Cookie"] = "user-id=u-1";

            var result = await controller.Me();
            var ok = Assert.IsType<OkObjectResult>(result);
            var body = Assert.IsType<UserResponseDto>(ok.Value);
            Assert.Equal("u-1", body.Id);
        }

        [Fact]
        public void Logout_ReturnsOk()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);
            var service = new AuthService(mockUserRepo.Object, extRepo, db);
            var config = new ConfigurationBuilder().Build();

            var controller = new AuthController(service, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var result = controller.Logout();
            var ok = Assert.IsType<OkObjectResult>(result);
            Assert.Equal(200, ok.StatusCode);
        }

        [Fact]
        public void WhoAmI_ReturnsNameAndRoles()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);
            var svc = new AuthService(mockUserRepo.Object, extRepo, db);
            var config = new ConfigurationBuilder().Build();

            var controller = new AuthController(svc, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var claims = new[] { new Claim(ClaimTypes.NameIdentifier, "userX"), new Claim(ClaimTypes.Role, "Admin") };
            controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"));

            var result = controller.WhoAmI();
            var ok = Assert.IsType<OkObjectResult>(result);
            var anon = ok.Value!;
            var nameProp = anon.GetType().GetProperty("name");
            var rolesProp = anon.GetType().GetProperty("roles");
            Assert.NotNull(nameProp);
            Assert.NotNull(rolesProp);
            Assert.Equal("userX", nameProp!.GetValue(anon));
        }

        [Fact]
        public void CheckRole_ReturnsOkOrForbid()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);
            var svc = new AuthService(mockUserRepo.Object, extRepo, db);
            var config = new ConfigurationBuilder().Build();

            var controller = new AuthController(svc, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            // user with role
            controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.Role, "Admin") }, "TestAuth"));
            var okResult = controller.CheckRole("Admin");
            Assert.IsType<OkResult>(okResult);

            // user without role
            controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.Role, "User") }, "TestAuth"));
            var forbidResult = controller.CheckRole("Admin");
            Assert.IsType<ForbidResult>(forbidResult);
        }

        [Fact]
        public async Task DevLoginAs_DevEnvironment_Works()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);

            mockUserRepo.Setup(r => r.GetByUserIdAsync("u-dev")).ReturnsAsync(new User("u-dev", "Dev", "dev@ex.com", Domain.Model.User.ValueObjects.Role.Admin, Domain.Model.User.ValueObjects.Status.Active));
            var svc = new AuthService(mockUserRepo.Object, extRepo, db);

            var config = new ConfigurationBuilder().Build();
            var envMock = new Moq.Mock<IHostEnvironment>();
            envMock.SetupGet(e => e.EnvironmentName).Returns(Microsoft.Extensions.Hosting.Environments.Development);

            var controller = new AuthController(svc, config, envMock.Object)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var result = await controller.DevLoginAs("u-dev");
            var ok = Assert.IsType<OkObjectResult>(result);
            var body = Assert.IsType<UserResponseDto>(ok.Value);
            Assert.Equal("u-dev", body.Id);
        }

        [Fact]
        public async Task DevLoginAs_NonDev_ReturnsNotFound()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);
            var svc = new AuthService(mockUserRepo.Object, extRepo, db);

            var config = new ConfigurationBuilder().Build();
            var envMock = new Moq.Mock<IHostEnvironment>();
            envMock.SetupGet(e => e.EnvironmentName).Returns("Production");

            var controller = new AuthController(svc, config, envMock.Object)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var result = await controller.DevLoginAs("u-x");
            Assert.IsType<NotFoundResult>(result);
        }

        [Fact]
        public async Task LinkExternal_AdminKeyNotConfigured_Returns500()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);
            var svc = new AuthService(mockUserRepo.Object, extRepo, db);

            var config = new ConfigurationBuilder().Build();
            var controller = new AuthController(svc, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var req = new LinkExternalRequestDto { UserId = "u", Provider = "google", ProviderId = "p" };
            var result = await controller.LinkExternal(req);
            var status = Assert.IsType<ObjectResult>(result);
            Assert.Equal(500, status.StatusCode);
        }

        [Fact]
        public async Task LinkExternal_InvalidAdminKey_ReturnsUnauthorized()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);
            var svc = new AuthService(mockUserRepo.Object, extRepo, db);

            var config = new ConfigurationBuilder().AddInMemoryCollection(new System.Collections.Generic.Dictionary<string,string?> { { "AdminApiKey", "right" } }).Build();
            var controller = new AuthController(svc, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };
            controller.HttpContext.Request.Headers["X-Admin-Key"] = "wrong";

            var req = new LinkExternalRequestDto { UserId = "u", Provider = "google", ProviderId = "p" };
            var result = await controller.LinkExternal(req);
            Assert.IsType<UnauthorizedObjectResult>(result);
        }

        [Fact]
        public async Task LinkExternal_ValidAdminKey_Succeeds()
        {
            var mockUserRepo = new Moq.Mock<Domain.Repository.IUserRepository>();
            using var db = NewInMemoryDb();
            var extRepo = new ExternalIdentityRepository(db);

            mockUserRepo.Setup(r => r.GetByUserIdAsync("u-link")).ReturnsAsync(new User("u-link", "L", "l@ex.com", Domain.Model.User.ValueObjects.Role.Admin, Domain.Model.User.ValueObjects.Status.Active));
            var svc = new AuthService(mockUserRepo.Object, extRepo, db);

            var config = new ConfigurationBuilder().AddInMemoryCollection(new System.Collections.Generic.Dictionary<string,string?> { { "AdminApiKey", "right" } }).Build();
            var controller = new AuthController(svc, config)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };
            controller.HttpContext.Request.Headers["X-Admin-Key"] = "right";

            var req = new LinkExternalRequestDto { UserId = "u-link", Provider = "google", ProviderId = "sub-link" };
            var result = await controller.LinkExternal(req);
            var ok = Assert.IsType<OkObjectResult>(result);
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
