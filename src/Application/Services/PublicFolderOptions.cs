namespace Application.Services;

public class PublicFolderOptions
{
    public string RootPath { get; set; } = "/srv/port_public";
    public string AuditLogPath { get; set; } = "/var/log/port_public_access.log";
    public string TempPath { get; set; } = "/tmp/port_public_uploads";
}

