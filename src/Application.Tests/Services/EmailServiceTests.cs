using System.Threading.Tasks;
using Xunit;
using Microsoft.Extensions.Configuration;
using Application.Services;
using System.Collections.Generic;

namespace Application.Tests.Services
{
    public class EmailServiceTests
    {
        [Fact]
        public async Task SendActivationEmailAsync_MissingPassword_ReturnsFalse()
        {
            var inMemorySettings = new Dictionary<string, string> {
                ["Email:SmtpHost"] = "smtp.example.com",
                ["Email:SmtpPort"] = "587",
                ["Email:SmtpUser"] = "user@example.com",
                ["Email:SmtpPassword"] = "your-app-password-here",
                ["Email:FromEmail"] = "noreply@example.com"
            };

            var config = new ConfigurationBuilder().AddInMemoryCollection(inMemorySettings).Build();
            var svc = new EmailService(config);
            var ok = await svc.SendActivationEmailAsync("to@example.com", "To", "https://activate.example.com");
            Assert.False(ok);
        }

        [Fact]
        public async Task SendActivationEmailAsync_InvalidHost_ReturnsFalse()
        {
            var inMemorySettings = new Dictionary<string, string> {
                ["Email:SmtpHost"] = "invalid-host",
                ["Email:SmtpPort"] = "587",
                ["Email:SmtpUser"] = "user@example.com",
                ["Email:SmtpPassword"] = "realpassword",
                ["Email:FromEmail"] = "noreply@example.com",
                ["Email:IgnoreSslErrors"] = "true"
            };

            var config = new ConfigurationBuilder().AddInMemoryCollection(inMemorySettings).Build();
            var svc = new EmailService(config);
            var result = await svc.SendActivationEmailAsync("to@example.com", "To", "https://activate.example.com");
            Assert.False(result);
        }
    }
}
