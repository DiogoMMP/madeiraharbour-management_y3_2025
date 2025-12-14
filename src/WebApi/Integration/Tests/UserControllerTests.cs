using Api.routes;
using Application.Services;
using DataModel.DTO;
using DataModel.Repository;
using Domain.Model.User.Entities;
using Domain.Model.User.ValueObjects;
using Domain.Repository;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Moq;
using Xunit;

namespace IntegrationTests.Tests
{
    public class UserControllerTests
    {
        private static DatabaseContext NewInMemoryDb()
        {
            var options = new DbContextOptionsBuilder<DatabaseContext>()
                .UseInMemoryDatabase(databaseName: System.Guid.NewGuid().ToString())
                .Options;
            var config = new ConfigurationBuilder().Build();
            return new DatabaseContext(options, config);
        }

        [Fact]
        public async Task GetAllUsers_ReturnsOkWithUsers()
        {
            // Arrange: create a user repo mock to back a UserService
            var userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            var users = new System.Collections.Generic.List<User> { new User("u1", "A", "a@ex.com", Role.Admin, Status.Active) };
            userRepoMock.Setup(r => r.GetAllAsync()).ReturnsAsync(users);

            var portMock = new Mock<IPortAuthorityOfficerRepository>(MockBehavior.Loose);
            var shipMock = new Mock<IShippingAgentRepresentativeRepository>(MockBehavior.Loose);
            var userService = new UserService(userRepoMock.Object, portMock.Object, shipMock.Object);
            var controller = new UserController(userService);

            // Act
            var result = await controller.GetAllUsers();

            // Assert
            var ok = Assert.IsType<OkObjectResult>(result.Result);
            var value = Assert.IsAssignableFrom<System.Collections.Generic.IEnumerable<UserDto>>(ok.Value);
            Assert.Single(value);
        }

        [Fact]
        public async Task CreateUser_ReturnsCreated_OnSuccess()
        {
            var userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            var req = new CreateUserRequestDto { UserId = "u-new", Name = "New", Email = "new@example.com" };

            // Simulate repository flow used by UserService
            userRepoMock.Setup(r => r.GetByUserIdAsync("u-new")).ReturnsAsync((User?)null);
            userRepoMock.Setup(r => r.GetByEmailAsync("new@example.com")).ReturnsAsync((User?)null);
            userRepoMock.Setup(r => r.AddAsync(It.IsAny<User>())).ReturnsAsync((User u) => u);

            var portMock = new Mock<IPortAuthorityOfficerRepository>(MockBehavior.Loose);
            var shipMock = new Mock<IShippingAgentRepresentativeRepository>(MockBehavior.Loose);
            var userService = new UserService(userRepoMock.Object, portMock.Object, shipMock.Object);
            var controller = new UserController(userService);

            var result = await controller.CreateUser(req);
            var created = Assert.IsType<CreatedResult>(result);
            Assert.Equal(201, created.StatusCode);
        }

        [Fact]
        public async Task CreateUser_ReturnsConflict_OnExistingEmail()
        {
            var userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            var req = new CreateUserRequestDto { UserId = "u-new", Name = "New", Email = "e@ex.com" };

            // existing by email
            userRepoMock.Setup(r => r.GetByUserIdAsync(It.IsAny<string>())).ReturnsAsync((User?)null);
            userRepoMock.Setup(r => r.GetByEmailAsync("e@ex.com")).ReturnsAsync(new User("u-e", "E", "e@ex.com", Role.Guest, Status.Inactive));

            var portMock = new Mock<IPortAuthorityOfficerRepository>(MockBehavior.Loose);
            var shipMock = new Mock<IShippingAgentRepresentativeRepository>(MockBehavior.Loose);
            var userService = new UserService(userRepoMock.Object, portMock.Object, shipMock.Object);
            var controller = new UserController(userService);

            var result = await controller.CreateUser(req);
            var conflict = Assert.IsType<ConflictObjectResult>(result);
            Assert.Equal(409, conflict.StatusCode);
        }

        [Fact]
        public async Task GetUserById_ReturnsNotFound_WhenNull()
        {
            var userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            userRepoMock.Setup(r => r.GetByUserIdAsync("u-miss")).ReturnsAsync((User?)null);
            var portMock = new Mock<IPortAuthorityOfficerRepository>(MockBehavior.Loose);
            var shipMock = new Mock<IShippingAgentRepresentativeRepository>(MockBehavior.Loose);
            var userService = new UserService(userRepoMock.Object, portMock.Object, shipMock.Object);
            var controller = new UserController(userService);

            var result = await controller.GetUserById("u-miss");
            Assert.IsType<NotFoundResult>(result.Result);
        }

        [Fact]
        public async Task AddRoleToUser_ReturnsBadRequest_OnFailure()
        {
            var userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            // AddRoleToUserAsync will be called via UserService.AddRoleToUserAsync => it calls IUserRepository.GetByUserIdAsync then AddRoleAsync
            userRepoMock.Setup(r => r.GetByUserIdAsync("u1")).ReturnsAsync(new User("u1", "U", "u@ex.com", Role.Pending, Status.Inactive));
            userRepoMock.Setup(r => r.AddRoleAsync("u1", Role.Guest)).ReturnsAsync((User?)null);

            var portMock = new Mock<IPortAuthorityOfficerRepository>(MockBehavior.Loose);
            var shipMock = new Mock<IShippingAgentRepresentativeRepository>(MockBehavior.Loose);
            var userService = new UserService(userRepoMock.Object, portMock.Object, shipMock.Object);
            var controller = new UserController(userService);

            var result = await controller.AddRoleToUser("u1", "Guest");
            var bad = Assert.IsType<BadRequestObjectResult>(result.Result);
            Assert.Equal(400, bad.StatusCode);
        }

        [Fact]
        public async Task ActivateUser_ReturnsOk_WhenActivated()
        {
            var userRepoMock = new Mock<IUserRepository>(MockBehavior.Strict);
            userRepoMock.Setup(r => r.GetByUserIdAsync("u-act")).ReturnsAsync(new User("u-act", "Act", "act@ex.com", Role.Guest, Status.Inactive));
            userRepoMock.Setup(r => r.UpdateStatusAsync("u-act", Status.Active)).ReturnsAsync(new User("u-act", "Act", "act@ex.com", Role.Guest, Status.Active));

            var portMock = new Mock<IPortAuthorityOfficerRepository>(MockBehavior.Loose);
            var shipMock = new Mock<IShippingAgentRepresentativeRepository>(MockBehavior.Loose);
            var userService = new UserService(userRepoMock.Object, portMock.Object, shipMock.Object);
            var controller = new UserController(userService);

            var result = await controller.ActivateUser("u-act");
            var ok = Assert.IsType<OkObjectResult>(result);
            Assert.Equal(200, ok.StatusCode);
        }
    }
}
