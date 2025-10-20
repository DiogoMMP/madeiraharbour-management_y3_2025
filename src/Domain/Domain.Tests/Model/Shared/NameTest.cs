using System;
using Xunit;
using Domain.Model.Shared;

namespace Domain.Tests.Model.Shared
{
    /// <summary>
    /// Unit tests for the Name value object.
    /// </summary>
    public class NameTest
    {
        /// <summary>
        /// Test that the constructor sets the value correctly for a valid name.
        /// </summary>
        [Fact]
        public void Constructor_SetsValue_ForValidName()
        {
            var n = new Name("John Doe");
            Assert.Equal("John Doe", n.Value);
            Assert.Equal("John Doe", n.ToString());
        }

        /// <summary>
        /// Test that the constructor throws an exception for null or whitespace names.
        /// </summary>
        /// <param name="input">
        /// the invalid name to test
        /// </param>
        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("  ")]
        public void Constructor_Throws_ForNullOrWhiteSpace(string? input)
        {
            Assert.Throws<ArgumentException>(() => new Name(input!));
        }

        /// <summary>
        /// Test that the constructor throws an exception when the name contains digits.
        /// </summary>
        [Fact]
        public void Constructor_Throws_WhenContainsDigits()
        {
            Assert.Throws<ArgumentException>(() => new Name("John3"));
        }

        /// <summary>
        /// Test that ContainsDigits method works as expected.
        /// </summary>
        /// <param name="s">
        /// the string to check
        /// </param>
        [Theory]
        [InlineData("abc")]
        [InlineData("123")]
        [InlineData("")]
        public void ContainsDigits_Works_AsExpected(string s)
        {
            var n = new Name("Valid");
            bool expected = !string.IsNullOrEmpty(s) && System.Linq.Enumerable.Any(s, char.IsDigit);
            Assert.Equal(expected, n.ContainsDigits(s));
        }

        /// <summary>
        /// Test that Update method changes the value when given a valid name.
        /// </summary>
        [Fact]
        public void Update_ChangesValue_WhenValid()
        {
            var n = new Name("Alice");
            n.Update("Bob");
            Assert.Equal("Bob", n.Value);
        }

        /// <summary>
        /// Test that Update method throws an exception when given an invalid name.
        /// </summary>
        [Fact]
        public void Update_Throws_WhenInvalid()
        {
            var n = new Name("Alice");
            Assert.Throws<ArgumentException>(() => n.Update("123"));
        }
    }
}