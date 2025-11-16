using System.ComponentModel.DataAnnotations;

namespace DataModel.Model
{
    public class AccessLogModel
    {
        [Key]
        public int Id { get; set; }
        public DateTime Timestamp { get; set; }
        public string? UserName { get; set; }
        public string? Role { get; set; }
        public string? Method { get; set; }
        public string? Path { get; set; }
        public int StatusCode { get; set; }
        public string? RemoteIp { get; set; }
    }
}

