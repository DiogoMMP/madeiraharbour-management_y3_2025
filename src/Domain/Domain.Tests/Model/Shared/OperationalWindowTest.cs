using System;
using System.Collections.Generic;
using System.Linq;
using Xunit;
using Domain.Model.Shared;

namespace Domain.Tests.Model.Shared
{
    /// <summary>
    /// Tests for OperationalWindow and TimeInterval classes.
    /// </summary>
    public class OperationalWindowTest
    {
        /// <summary>
        /// Tests that TimeInterval.Create sets Start and End correctly.
        /// </summary>
        [Fact]
        public void TimeInterval_Create_SetsStartAndEnd()
        {
            var t = TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10));
            Assert.Equal(TimeSpan.FromHours(7), t.Start);
            Assert.Equal(TimeSpan.FromHours(10), t.End);
        }

        /// <summary>
        /// Tests that TimeInterval.Create throws exceptions on invalid ranges.
        /// </summary>
        [Fact]
        public void TimeInterval_Create_Throws_OnInvalidRanges()
        {
            // start >= end
            Assert.Throws<ArgumentException>(() => TimeInterval.Create(TimeSpan.FromHours(10), TimeSpan.FromHours(10)));

            // start < 0
            Assert.Throws<ArgumentOutOfRangeException>(() => TimeInterval.Create(TimeSpan.FromHours(-1), TimeSpan.FromHours(1)));

            // end > 24h
            Assert.Throws<ArgumentOutOfRangeException>(() => TimeInterval.Create(TimeSpan.FromHours(23), TimeSpan.FromDays(1).Add(TimeSpan.FromMinutes(1))));
        }

        /// <summary>
        /// Tests that TimeInterval.ParseTime correctly parses valid time strings.
        /// </summary>
        /// <param name="input">
        /// The input time string to parse.
        /// </param>
        [Theory]
        [InlineData("7:00")]
        [InlineData("07:00")]
        [InlineData("7:00 AM")]
        public void TimeInterval_ParseTime_ParsesValidStrings(string input)
        {
            var ts = TimeInterval.ParseTime(input);
            Assert.IsType<TimeSpan>(ts);
        }

        /// <summary>
        /// Tests that TimeInterval.ParseTime throws exceptions on invalid time strings.
        /// </summary>
        /// <param name="input">
        /// The invalid input time string.
        /// </param>
        [Theory]
        [InlineData("")]
        [InlineData("not-a-time")]
        public void TimeInterval_ParseTime_Throws_OnInvalid(string input)
        {
            Assert.ThrowsAny<Exception>(() => TimeInterval.ParseTime(input));
        }
        
        /// <summary>
        /// Tests that TimeInterval.ToString includes "from" and "to".
        /// </summary>
        [Fact]
        public void TimeInterval_ToString_ContainsFromAndTo()
        {
            var t = TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(9).Add(TimeSpan.FromMinutes(30)));
            var s = t.ToString();
            Assert.Contains("from", s, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("to", s, StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>
        /// Tests that TimeInterval equality operators work as expected.
        /// </summary>
        [Fact]
        public void TimeInterval_EqualityOperators_Work()
        {
            var a = TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(9));
            var b = TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(9));
            var c = TimeInterval.Create(TimeSpan.FromHours(8), TimeSpan.FromHours(10));

            Assert.True(a.Equals(b));
            Assert.True(a == b);
            Assert.False(a != b);
            Assert.False(a.Equals(c));
            Assert.False(a == c);
        }

        /// <summary>
        /// Tests that OperationalWindow.Create with null input initializes all days as empty.
        /// </summary>
        [Fact]
        public void OperationalWindow_Create_NullReturns_AllDaysEmpty()
        {
            var w = OperationalWindow.Create(null);
            foreach (DayOfWeek d in Enum.GetValues(typeof(DayOfWeek)))
            {
                Assert.True(w.Schedule.ContainsKey(d));
                Assert.Empty(w.Schedule[d]);
            }

            var s = w.ToString();
            Assert.Contains("Monday: n/a;", s);
        }

        /// <summary>
        /// Tests that OperationalWindow.Create with intervals works and ToString includes intervals.
        /// </summary>
        [Fact]
        public void OperationalWindow_Create_WithIntervals_WorksAndToStringIncludesIntervals()
        {
            var mondayIntervals = new List<TimeInterval>
            {
                TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(9)),
                TimeInterval.Create(TimeSpan.FromHours(10), TimeSpan.FromHours(12))
            };

            var windows = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>?>
            {
                { DayOfWeek.Monday, mondayIntervals }
            };

            var w = OperationalWindow.Create(windows);
            Assert.NotNull(w);
            Assert.True(w.Schedule.ContainsKey(DayOfWeek.Monday));
            Assert.Equal(2, w.Schedule[DayOfWeek.Monday].Count);

            var s = w.ToString();
            Assert.Contains("Monday:", s);
            Assert.Contains("from", s);
        }

        /// <summary>
        /// Tests that OperationalWindow.Create throws an exception on overlapping intervals.
        /// </summary>
        [Fact]
        public void OperationalWindow_Create_Throws_OnOverlappingIntervals()
        {
            var overlaps = new List<TimeInterval>
            {
                TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(10)),
                TimeInterval.Create(TimeSpan.FromHours(9).Add(TimeSpan.FromMinutes(30)), TimeSpan.FromHours(11))
            };

            var windows = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>?>
            {
                { DayOfWeek.Monday, overlaps }
            };

            Assert.Throws<ArgumentException>(() => OperationalWindow.Create(windows));
        }

        /// <summary>
        /// Tests that OperationalWindow equality works and implicit conversion to dictionary functions.
        /// </summary>
        [Fact]
        public void OperationalWindow_Equality_Works_And_ImplicitConversion()
        {
            var mondayIntervals = new List<TimeInterval>
            {
                TimeInterval.Create(TimeSpan.FromHours(7), TimeSpan.FromHours(9))
            };

            var windows = new Dictionary<DayOfWeek, IEnumerable<TimeInterval>?>
            {
                { DayOfWeek.Monday, mondayIntervals }
            };

            var w1 = OperationalWindow.Create(windows);
            var w2 = OperationalWindow.Create(windows);

            Assert.True(w1.Equals(w2));
            // implicit conversion to dictionary
            var dict = (Dictionary<DayOfWeek, List<TimeInterval>>)w1;
            Assert.True(dict.ContainsKey(DayOfWeek.Monday));
            Assert.Single(dict[DayOfWeek.Monday]);
        }
    }
}