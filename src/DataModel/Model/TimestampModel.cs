using Domain.Model.VesselVisitNotification.ValueObjects;

namespace DataModel.Model;

using DTO;

/// <summary>
/// Persistence model representing a collection of timestamps.
/// Mirrors <see cref="TimestampDTO"/>.
/// </summary>
public class TimestampModel
{
    public List<string> Timestamps { get; set; } = new List<string>();

    protected TimestampModel() { }

    public TimestampModel(List<string> timestamps)
    {
        Timestamps = timestamps;
    }

    public TimestampModel(TimestampDTO dto)
    {
        Timestamps = dto.Timestamps;
    }

    public TimestampModel(Timestamp domain)
    {
        Timestamps = domain.Timestamps;
    }
}
