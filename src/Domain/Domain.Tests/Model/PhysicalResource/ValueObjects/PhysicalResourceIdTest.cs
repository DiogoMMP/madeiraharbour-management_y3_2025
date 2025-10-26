// ...existing code...

using System;
using Xunit;
using Domain.Model.PhysicalResource.ValueObjects;

namespace Domain.Tests.Model.PhysicalResource
{
    /// <summary>
    /// Tests for the PhysicalResourceId value object.
    /// </summary>
    public class PhysicalResourceIdTest
    {
        /// <summary>
        /// Valid id should be stored as provided.
        /// </summary>
        [Fact]
        public void Create_WithValidValue_SetsValue()
        {
            var id = new PhysicalResourceId("PR-123");
            Assert.Equal("PR-123", id.Value);
        }

        /// <summary>
        /// Null, empty or whitespace ids are not allowed.
        /// </summary>
        [Theory]
        [InlineData("")]
        [InlineData("   ")]
        public void Create_WithInvalidValue_Throws(string input)
        {
            Assert.Throws<ArgumentException>(() => new PhysicalResourceId(input));
        }

        /// <summary>
        /// Ids longer than 20 characters should throw.
        /// </summary>
        [Fact]
        public void Create_WithTooLongValue_Throws()
        {
            var longValue = new string('A', 21);
            Assert.Throws<ArgumentException>(() => new PhysicalResourceId(longValue));
        }

        /// <summary>
        /// Equality is case-insensitive.
        /// </summary>
        [Fact]
        public void Equals_IsCaseInsensitive()
        {
            var a = new PhysicalResourceId("abc123");
            var b = new PhysicalResourceId("ABC123");
            Assert.True(a.Equals(b));
            Assert.Equal(a.GetHashCode(), b.GetHashCode());
        }
    }
}

