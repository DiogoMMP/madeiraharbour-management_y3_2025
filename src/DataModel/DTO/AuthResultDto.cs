namespace DataModel.DTO;


public enum AuthResultStatus
{
    Ok,
    Unauthorized,
    NotFound,
    Conflict,
    BadRequest
}
public class AuthResult<T>
{
    public AuthResultStatus Status { get; set; }
    public T? Payload { get; set; }
    public object? Extra { get; set; }
    public string? UserIdCookie { get; set; } // when set, caller should set cookie "user-id" to this value
    public bool DeleteUserIdCookie { get; set; } // when true, caller should delete cookie "user-id"

    public static AuthResult<T> Ok(T payload, string? userIdCookie = null, object? extra = null)
        => new AuthResult<T> { Status = AuthResultStatus.Ok, Payload = payload, UserIdCookie = userIdCookie, Extra = extra };

    public static AuthResult<T> Unauthorized(object? extra = null)
        => new AuthResult<T> { Status = AuthResultStatus.Unauthorized, Extra = extra };

    public static AuthResult<T> NotFound(object? extra = null)
        => new AuthResult<T> { Status = AuthResultStatus.NotFound, Extra = extra };

    public static AuthResult<T> Conflict(object? extra = null)
        => new AuthResult<T> { Status = AuthResultStatus.Conflict, Extra = extra };

    public static AuthResult<T> BadRequest(object? extra = null)
        => new AuthResult<T> { Status = AuthResultStatus.BadRequest, Extra = extra };

    public static AuthResult<T> DeleteCookieOk(object? extra = null)
        => new AuthResult<T> { Status = AuthResultStatus.Ok, DeleteUserIdCookie = true, Extra = extra };
}