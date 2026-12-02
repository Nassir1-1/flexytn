using System;
using System.Security.Claims;
using MySql.Data.MySqlClient;
using BillingService.Utils;
using BillingService.Contracts;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Text;

namespace BillingService.Services
{
    public class BillingServiceImpl : IBillingService
    {
        private readonly string _connectionString;
        private readonly string _partnerSecret;

        public BillingServiceImpl()
        {
            EnvLoader.Load();
            _connectionString = EnvLoader.ConnectionString;
            _partnerSecret = EnvLoader.PartnerSecret;
            
            Console.WriteLine($"[BillingService] Connection string: {_connectionString}");
        }

        // ----------------- Add Subscriber with PayPal Support -----------------
        public string AddSubscriber(
            string email,
            string plan,
            string status,
            DateTime startDate,
            DateTime endDate,
            string partnerAccessToken)
        {
            string realEmail = email;
            string role = "USER";

            try
            {
                Console.WriteLine($"[AddSubscriber] Starting - Email: {email}, Plan: {plan}");

                // Check if token is a JWT (starts with "eyJ") or a PayPal transaction ID
                if (!string.IsNullOrEmpty(partnerAccessToken) && partnerAccessToken.StartsWith("eyJ"))
                {
                    Console.WriteLine("[AddSubscriber] Token is JWT, validating...");
                    var (tokenEmail, tokenRole) = ValidatePartnerTokenAndGetEmailAndRole(partnerAccessToken);
                    realEmail = tokenEmail;
                    role = tokenRole;
                    Console.WriteLine($"[AddSubscriber] JWT validated - Email: {realEmail}, Role: {role}");
                }
                else
                {
                    Console.WriteLine("[AddSubscriber] Token is PayPal transaction ID, using email from parameter");
                }

                Console.WriteLine($"[AddSubscriber] Opening database connection...");
                using var conn = new MySqlConnection(_connectionString);
                conn.Open();
                Console.WriteLine($"[AddSubscriber] Database connected successfully");

                // STEP 1: Ensure user exists in users table
                string checkUserQuery = "SELECT COUNT(*) FROM users WHERE email = @Email";
                using (var checkCmd = new MySqlCommand(checkUserQuery, conn))
                {
                    checkCmd.Parameters.AddWithValue("@Email", realEmail);
                    var userExists = Convert.ToInt32(checkCmd.ExecuteScalar()) > 0;
                    
                    if (!userExists)
                    {
                        Console.WriteLine($"[AddSubscriber] User {realEmail} doesn't exist, creating...");
                        
                        // Extract username from email (part before @)
                        string username = realEmail.Split('@')[0];
                        
                        string insertUserQuery = @"
                            INSERT INTO users (email, username)
                            VALUES (@Email, @Username)";
                        
                        using var insertUserCmd = new MySqlCommand(insertUserQuery, conn);
                        insertUserCmd.Parameters.AddWithValue("@Email", realEmail);
                        insertUserCmd.Parameters.AddWithValue("@Username", username);
                        insertUserCmd.ExecuteNonQuery();
                        Console.WriteLine($"[AddSubscriber] User {realEmail} created successfully with username: {username}");
                    }
                    else
                    {
                        Console.WriteLine($"[AddSubscriber] User {realEmail} already exists");
                    }
                }

                // STEP 2: Check if user already has an active subscription
                string checkActiveQuery = @"
                    SELECT COUNT(*) FROM subscriptions 
                    WHERE email = @Email AND status = 'ACTIVE' AND end_date > @Now";
                
                using (var checkActiveCmd = new MySqlCommand(checkActiveQuery, conn))
                {
                    checkActiveCmd.Parameters.AddWithValue("@Email", realEmail);
                    checkActiveCmd.Parameters.AddWithValue("@Now", DateTime.UtcNow);
                    var hasActive = Convert.ToInt32(checkActiveCmd.ExecuteScalar()) > 0;
                    
                    if (hasActive)
                    {
                        Console.WriteLine($"[AddSubscriber] User {realEmail} already has an active subscription");
                        throw new Exception("User already has an active subscription. Cannot add another until current subscription expires.");
                    }
                }

                // STEP 3: Deactivate any old expired subscriptions
                string deactivateQuery = @"
                    UPDATE subscriptions 
                    SET status = 'EXPIRED' 
                    WHERE email = @Email AND status = 'ACTIVE' AND end_date <= @Now";
                
                using (var deactivateCmd = new MySqlCommand(deactivateQuery, conn))
                {
                    deactivateCmd.Parameters.AddWithValue("@Email", realEmail);
                    deactivateCmd.Parameters.AddWithValue("@Now", DateTime.UtcNow);
                    int deactivated = deactivateCmd.ExecuteNonQuery();
                    if (deactivated > 0)
                    {
                        Console.WriteLine($"[AddSubscriber] Deactivated {deactivated} expired subscription(s) for {realEmail}");
                    }
                }

                // STEP 4: Add new subscription (only insert, no update)
                string query = @"
                    INSERT INTO subscriptions (email, plan, status, start_date, end_date)
                    VALUES (@Email, @Plan, @Status, @StartDate, @EndDate);
                ";

                using var cmd = new MySqlCommand(query, conn);
                cmd.Parameters.AddWithValue("@Email", realEmail);
                cmd.Parameters.AddWithValue("@Plan", plan);
                cmd.Parameters.AddWithValue("@Status", status);
                cmd.Parameters.AddWithValue("@StartDate", startDate);
                cmd.Parameters.AddWithValue("@EndDate", endDate);

                Console.WriteLine($"[AddSubscriber] Executing subscription query for email: {realEmail}");
                cmd.ExecuteNonQuery();
                Console.WriteLine($"[AddSubscriber] Subscription created/updated successfully");

                if (role == "ADMIN")
                    return $"ADMIN {realEmail} added/activated, bypassed payment";

                return $"Subscriber {realEmail} added/updated";
            }
            catch (MySqlException mysqlEx)
            {
                Console.WriteLine($"[AddSubscriber] MySQL Error Code: {mysqlEx.Number}");
                Console.WriteLine($"[AddSubscriber] MySQL Error: {mysqlEx.Message}");
                Console.WriteLine($"[AddSubscriber] MySQL Stack: {mysqlEx.StackTrace}");
                throw new Exception($"Database error: {mysqlEx.Message} (Code: {mysqlEx.Number})", mysqlEx);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[AddSubscriber] Error Type: {ex.GetType().Name}");
                Console.WriteLine($"[AddSubscriber] Error Message: {ex.Message}");
                Console.WriteLine($"[AddSubscriber] Stack Trace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[AddSubscriber] Inner Exception: {ex.InnerException.Message}");
                }
                throw new Exception($"Failed to add subscriber: {ex.Message}", ex);
            }
        }

        // ----------------- Check Subscription Status -----------------
        public (bool HasActiveSubscription, string Plan, DateTime? EndDate) CheckSubscription(string email)
        {
            try
            {
                using var conn = new MySqlConnection(_connectionString);
                conn.Open();

                string query = @"
                    SELECT plan, status, end_date 
                    FROM subscriptions 
                    WHERE email = @Email AND status = 'ACTIVE' AND end_date > @Now
                    LIMIT 1";

                using var cmd = new MySqlCommand(query, conn);
                cmd.Parameters.AddWithValue("@Email", email);
                cmd.Parameters.AddWithValue("@Now", DateTime.UtcNow);

                using var reader = cmd.ExecuteReader();
                if (reader.Read())
                {
                    return (
                        true,
                        reader.GetString("plan"),
                        reader.GetDateTime("end_date")
                    );
                }

                return (false, null, null);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[CheckSubscription] Error: {ex.Message}");
                throw new Exception($"Failed to check subscription: {ex.Message}", ex);
            }
        }

        // ----------------- Modify Subscriber -----------------
        public string ModifySubscriber(
            string email,
            string plan,
            string status,
            DateTime startDate,
            DateTime endDate,
            string partnerAccessToken)
        {
            var (realEmail, _) = ValidatePartnerTokenAndGetEmailAndRole(partnerAccessToken);

            using var conn = new MySqlConnection(_connectionString);
            conn.Open();

            string query = @"
                UPDATE subscriptions
                SET plan=@Plan,
                    status=@Status,
                    start_date=@StartDate,
                    end_date=@EndDate
                WHERE email=@Email;
            ";

            using var cmd = new MySqlCommand(query, conn);
            cmd.Parameters.AddWithValue("@Email", realEmail);
            cmd.Parameters.AddWithValue("@Plan", plan);
            cmd.Parameters.AddWithValue("@Status", status);
            cmd.Parameters.AddWithValue("@StartDate", startDate);
            cmd.Parameters.AddWithValue("@EndDate", endDate);

            int rows = cmd.ExecuteNonQuery();
            return rows > 0 ? "Subscriber updated" : "Subscriber not found";
        }

        // ----------------- Delete Subscriber -----------------
        public string DeleteSubscriber(
            string email,
            string partnerAccessToken)
        {
            var (realEmail, _) = ValidatePartnerTokenAndGetEmailAndRole(partnerAccessToken);

            using var conn = new MySqlConnection(_connectionString);
            conn.Open();

            string query = "DELETE FROM subscriptions WHERE email=@Email;";
            using var cmd = new MySqlCommand(query, conn);
            cmd.Parameters.AddWithValue("@Email", realEmail);

            int rows = cmd.ExecuteNonQuery();
            return rows > 0 ? "Subscriber deleted" : "Subscriber not found";
        }

        // ----------------- Partner Token Validation -----------------
        private (string Email, string Role) ValidatePartnerTokenAndGetEmailAndRole(string token)
        {
            try
            {
                var key = Encoding.UTF8.GetBytes(_partnerSecret);
                var tokenHandler = new JwtSecurityTokenHandler();
                var validationParams = new TokenValidationParameters
                {
                    ValidateIssuer = false,
                    ValidateAudience = false,
                    ValidateLifetime = false,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(key)
                };

                var principal = tokenHandler.ValidateToken(token, validationParams, out _);

                string email = principal.FindFirst("email")?.Value
                            ?? principal.FindFirst("sub")?.Value;

                string role = principal.FindFirst("role")?.Value ?? "USER";

                if (string.IsNullOrEmpty(email))
                    throw new UnauthorizedAccessException("Partner token has no email/sub");

                return (email, role);
            }
            catch (Exception ex)
            {
                throw new UnauthorizedAccessException($"Invalid partner token: {ex.Message}");
            }
        }
    }
}