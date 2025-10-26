using System;
using Xunit;
using Domain.Model.Staff.ValueObjects;

namespace Domain.Tests.Model.Staff.ValueObjects
{
    /// <summary>
    /// Unit tests for the StaffMemberStatus enum.
    /// </summary>
    public class StaffMemberStatusTest
    {
        /// <summary>
        /// Test that the StaffMemberStatus enum contains the expected values.
        /// </summary>
        [Fact]
        public void Enum_ShouldContain_Available_And_Unavailable()
        {
            var names = Enum.GetNames(typeof(StaffMemberStatus));
            Assert.Contains("Available", names);
            Assert.Contains("Unavailable", names);
        }

        /// <summary>
        /// Test that the default value of StaffMemberStatus is Available.
        /// </summary>
        [Fact]
        public void DefaultValue_ShouldBe_Available()
        {
            StaffMemberStatus defaultValue = default;
            Assert.Equal(StaffMemberStatus.Available, defaultValue);
        }

        /// <summary>
        /// Test that parsing strings to StaffMemberStatus enum works correctly.
        /// </summary>
        /// <param name="input">
        /// the string representation of the enum value
        /// </param>
        /// <param name="expected">
        /// The expected StaffMemberStatus enum value
        /// </param>
        [Theory]
        [InlineData("Available", StaffMemberStatus.Available)]
        [InlineData("Unavailable", StaffMemberStatus.Unavailable)]
        public void Parse_ShouldReturn_CorrectEnum(string input, StaffMemberStatus expected)
        {
            var parsed = Enum.Parse<StaffMemberStatus>(input);
            Assert.Equal(expected, parsed);
        }
    }
}