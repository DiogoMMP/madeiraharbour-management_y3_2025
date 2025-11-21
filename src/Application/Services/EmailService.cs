using MailKit.Net.Smtp;
using MimeKit;
using Microsoft.Extensions.Configuration;

namespace Application.Services;

/// <summary>
/// Service for sending emails (activation links, notifications, etc.)
/// </summary>
public class EmailService
{
    private readonly IConfiguration _configuration;

    public EmailService(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    /// <summary>
    /// Sends an activation email to a user with a clickable link.
    /// </summary>
    public async Task<bool> SendActivationEmailAsync(string toEmail, string toName, string activationUrl) {
        try
        {
            var smtpHost = _configuration["Email:SmtpHost"];
            var smtpPortStr = _configuration["Email:SmtpPort"];
            var smtpPort = !string.IsNullOrWhiteSpace(smtpPortStr) && int.TryParse(smtpPortStr, out var port) ? port : 587;
            var smtpUser = _configuration["Email:SmtpUser"];
            var smtpPassword = _configuration["Email:SmtpPassword"];
            var fromEmail = _configuration["Email:FromEmail"] ?? smtpUser;
            var fromName = _configuration["Email:FromName"] ?? "Port Management System";

            Console.WriteLine($"[Email] Preparing to send activation email to {toEmail}");
            Console.WriteLine($"[Email] SMTP Configuration:");
            Console.WriteLine($"[Email]   Host: {smtpHost}");
            Console.WriteLine($"[Email]   Port: {smtpPort}");
            Console.WriteLine($"[Email]   User: {smtpUser}");
            Console.WriteLine($"[Email]   From: {fromEmail} ({fromName})");
            Console.WriteLine($"[Email]   Password configured: {!string.IsNullOrWhiteSpace(smtpPassword)}");

            if (string.IsNullOrWhiteSpace(smtpPassword) || smtpPassword == "your-app-password-here")
            {
                Console.WriteLine($"[Email] ERROR: Gmail App Password not configured!");
                Console.WriteLine($"[Email] Please configure a valid App Password in appsettings.json");
                Console.WriteLine($"[Email] See CONFIGURACAO_EMAIL.md for instructions");
                return false;
            }

            // Create email message
            var message = new MimeMessage();
            message.From.Add(new MailboxAddress(fromName, fromEmail));
            message.To.Add(new MailboxAddress(toName, toEmail));
            message.Subject = "Activate Your Account";

            // HTML body with clickable link
            var bodyBuilder = new BodyBuilder
            {
                HtmlBody = $@"
<!DOCTYPE html>
<html>
<head>
    <style>
        body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
        .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
        .header {{ background-color: #0066cc; color: white; padding: 20px; text-align: center; }}
        .content {{ padding: 20px; background-color: #f9f9f9; }}
        .button {{ 
            display: inline-block; 
            padding: 15px 30px; 
            background-color: #0066cc; 
            color: white; 
            text-decoration: none; 
            border-radius: 5px; 
            margin: 20px 0;
            font-weight: bold;
        }}
        .footer {{ padding: 20px; text-align: center; font-size: 12px; color: #666; }}
    </style>
</head>
<body>
    <div class='container'>
        <div class='header'>
            <h1>Welcome to Port Management System</h1>
        </div>
        <div class='content'>
            <h2>Hello {toName},</h2>
            <p>Your account has been created successfully! To complete your registration and activate your account, please click the button below:</p>
            <div style='text-align: center;'>
                <a href='{activationUrl}' target='_blank' style='display:inline-block;padding:15px 30px;background-color:#0066cc;color:#ffffff !important;text-decoration:none;border-radius:5px;margin:20px 0;font-weight:bold;'>Activate My Account</a>
            </div>
            <p>Or copy and paste this link in your browser:</p>
            <p style='word-break: break-all; color: #0066cc;'>{activationUrl}</p>
            <p><strong>Important:</strong> This activation link will expire in 24 hours.</p>
            <p>After clicking the link, you'll be asked to sign in with Google to confirm your identity and activate your account.</p>
        </div>
        <div class='footer'>
            <p>If you didn't request this account, please ignore this email.</p>
            <p>&copy; 2025 Port Management System. All rights reserved.</p>
        </div>
    </div>
</body>
</html>",
                TextBody = $@"
Welcome to Port Management System

Hello {toName},

Your account has been created successfully! To complete your registration and activate your account, please visit:

{activationUrl}

This activation link will expire in 24 hours.

After clicking the link, you'll be asked to sign in with Google to confirm your identity and activate your account.

If you didn't request this account, please ignore this email.

© 2025 Port Management System. All rights reserved.
"
            };

            message.Body = bodyBuilder.ToMessageBody();

            Console.WriteLine($"[Email] Email message created successfully");
            Console.WriteLine($"[Email] Attempting to connect to SMTP server...");

            // Send email
            using var client = new SmtpClient();
            
            // For development, accept any SSL certificate (remove in production!)
            var ignoreSslErrorsStr = _configuration["Email:IgnoreSslErrors"];
            var ignoreSslErrors = !string.IsNullOrWhiteSpace(ignoreSslErrorsStr) && bool.Parse(ignoreSslErrorsStr);
            if (ignoreSslErrors)
            {
                Console.WriteLine($"[Email] WARNING: SSL certificate validation is disabled");
                client.ServerCertificateValidationCallback = (_, _, _, _) => true;
            }

            Console.WriteLine($"[Email] Connecting to {smtpHost}:{smtpPort} with StartTLS...");
            await client.ConnectAsync(smtpHost, smtpPort, MailKit.Security.SecureSocketOptions.StartTls);
            Console.WriteLine($"[Email] Connected successfully!");
            
            // Authenticate if credentials are provided
            if (!string.IsNullOrWhiteSpace(smtpUser) && !string.IsNullOrWhiteSpace(smtpPassword))
            {
                Console.WriteLine($"[Email] Authenticating as {smtpUser}...");
                await client.AuthenticateAsync(smtpUser, smtpPassword);
                Console.WriteLine($"[Email] Authentication successful!");
            }

            Console.WriteLine($"[Email] Sending email...");
            await client.SendAsync(message);
            Console.WriteLine($"[Email] Email sent successfully to {toEmail}!");
            
            await client.DisconnectAsync(true);
            Console.WriteLine($"[Email] Disconnected from SMTP server");

            return true;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[Email] ❌ FAILED to send activation email to {toEmail}");
            Console.WriteLine($"[Email] Error type: {ex.GetType().Name}");
            Console.WriteLine($"[Email] Error message: {ex.Message}");
            if (ex.InnerException != null)
            {
                Console.WriteLine($"[Email] Inner exception: {ex.InnerException.Message}");
            }
            Console.WriteLine($"[Email] Stack trace: {ex.StackTrace}");
            return false;
        }
    }
}
