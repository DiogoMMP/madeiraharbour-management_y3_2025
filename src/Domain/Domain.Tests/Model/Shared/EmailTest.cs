using System;
using Xunit;
using Domain.Model.Shared;


namespace Domain.Tests.Model.Shared
{
    /// <summary>
    /// Unit tests for the Email value object.
    /// </summary>
    public class EmailTest
    {
        /// <summary>
        /// Test that IsValid returns true for valid email addresses.
        /// </summary>
        /// <param name="input">
        /// the valid email address to test
        /// </param>
        [Theory]
        [InlineData("user@example.com")]
        [InlineData(" User@Example.Com ")]
        public void IsValid_ReturnsTrue_ForValidEmails(string input)
        {
            Assert.True(Email.IsValid(input));
        }

        /// <summary>
        /// Test that IsValid returns false for invalid email addresses.
        /// </summary>
        /// <param name="input">
        /// the invalid email address to test
        /// </param>
        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData(" ")]
        [InlineData("not-an-email")]
        [InlineData("user@")]
        public void IsValid_ReturnsFalse_ForInvalidEmails(string? input)
        {
            Assert.False(Email.IsValid(input));
        }

        /// <summary>
        /// Test that the constructor normalizes the email value by trimming whitespace and converting to lowercase.
        /// </summary>
        [Fact]
        public void Constructor_NormalizesValue_TrimAndLower()
        {
            var e = new Email(" User@Example.Com ");
            Assert.Equal("user@example.com", e.Value);
            Assert.Equal("user@example.com", e.ToString());
        }

        /// <summary>
        /// Test that the constructor throws an exception for invalid email addresses.
        /// </summary>
        [Fact]
        public void Constructor_Throws_OnInvalidEmail()
        {
            Assert.Throws<ArgumentException>(() => new Email("not-an-email"));
        }
    }
}