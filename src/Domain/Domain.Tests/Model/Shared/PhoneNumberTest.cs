using System;
using Xunit;
using Domain.Model.Shared;


namespace Domain.Tests.Model.Shared
{
    /// <summary>
    /// Tests for PhoneNumber class.
    /// </summary>
    public class PhoneNumberTest
    {
        /// <summary>
        /// Tests that the constructor normalizes various valid phone number formats to national format.
        /// </summary>
        /// <param name="input">
        /// The input phone number string.
        /// </param>
        /// <param name="expected">
        /// The expected normalized national format.
        /// </param>
        [Theory]
        [InlineData("912345678", "912345678")]
        [InlineData("+351912345678", "912345678")]
        [InlineData("00351912345678", "912345678")]
        [InlineData(" 91 234 5678 ", "912345678")]
        [InlineData("2-123-45678", "212345678")]
        public void Constructor_Normalizes_ToNational(string input, string expected)
        {
            var p = new PhoneNumber(input);
            Assert.Equal(expected, p.Value);
            Assert.Equal(expected, p.ToString());
        }

        /// <summary>
        /// Tests that the constructor throws ArgumentException on invalid inputs.
        /// </summary>
        /// <param name="input">
        /// The invalid input string.
        /// </param>
        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData(" ")]
        [InlineData("notanumber")]
        [InlineData("12345678")] // too short
        [InlineData("1234567890")] // too long
        [InlineData("812345678")] // invalid starting digit
        public void Constructor_Throws_OnInvalid(string? input)
        {
            Assert.Throws<ArgumentException>(() => new PhoneNumber(input!));
        }

        /// <summary>
        /// Tests that IsValid returns true for valid phone number formats.
        /// </summary>
        [Fact]
        public void IsValid_ReturnsTrue_ForValidNumbers()
        {
            var p = new PhoneNumber("912345678");
            Assert.True(p.IsValid("+351912345678"));
            Assert.True(p.IsValid(" 91 234 5678 "));
        }

        /// <summary>
        /// Tests that IsValid throws ArgumentException for invalid phone number formats.
        /// </summary>
        /// <param name="input">
        /// The invalid input string.
        /// </param>
        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("notanumber")]
        [InlineData("812345678")]
        public void IsValid_Throws_ForInvalid(string? input)
        {
            var p = new PhoneNumber("912345678");
            Assert.Throws<ArgumentException>(() => p.IsValid(input!));
        }
    }
}
