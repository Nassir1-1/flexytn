public class Subscription
{
    public string Email { get; set; }          // Unique user ID
    public string Username { get; set; }       // Display name
    public string Role { get; set; }           // ADMIN or USER
    public string Status { get; set; }         // ACTIVE, EXPIRED, CANCELED
    public DateTime StartDate { get; set; }    // Subscription start
    public DateTime EndDate { get; set; }      // Subscription end
    public DateTime CreatedAt { get; set; }    // Record creation time
    public string Plan { get; set; }           // Plan name
}
