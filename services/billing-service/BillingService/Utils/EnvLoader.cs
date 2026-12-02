using System;

namespace BillingService.Utils
{
    public static class EnvLoader
    {
        // Call this once at startup
        public static void Load()
        {
            // Load environment variables from .env (requires DotNetEnv)
            DotNetEnv.Env.Load();

            // Optional: Print for debugging (remove in production)
            Console.WriteLine("Loaded environment variables:");
            Console.WriteLine($"DB Server: {DatabaseServer}");
            Console.WriteLine($"Service Port: {BillingServicePort}");
            Console.WriteLine($"Partner Secret Loaded: {(string.IsNullOrEmpty(PartnerSecret) ? "NO" : "YES")}");
        }

        // Database variables
        public static string DatabaseServer =>
            Environment.GetEnvironmentVariable("BILLING_DB_SERVER") ?? "localhost";
        public static string DatabasePort =>
            Environment.GetEnvironmentVariable("BILLING_DB_PORT") ?? "3306";
        public static string DatabaseName =>
            Environment.GetEnvironmentVariable("BILLING_DB_NAME") ?? "billing";
        public static string DatabaseUser =>
            Environment.GetEnvironmentVariable("BILLING_DB_USER") ?? "root";
        public static string DatabasePassword =>
            Environment.GetEnvironmentVariable("BILLING_DB_PASSWORD") ?? "";
        public static string DatabaseAllowPublicKey =>
            Environment.GetEnvironmentVariable("BILLING_DB_ALLOWPUBLICKEYRETRIEVAL") ?? "true";
        public static string DatabaseSslMode =>
            Environment.GetEnvironmentVariable("BILLING_DB_SSLMODE") ?? "None";

        // Partner secret (required)
        public static string PartnerSecret =>
            Environment.GetEnvironmentVariable("PARTNER_SECRET") 
            ?? throw new InvalidOperationException("PARTNER_SECRET not set in environment variables.");

        // Service port
        public static string BillingServicePort =>
            Environment.GetEnvironmentVariable("BILLING_SERVICE_PORT") ?? "5000";

        // Build full MySQL connection string dynamically
        public static string ConnectionString =>
            $"server={DatabaseServer};port={DatabasePort};database={DatabaseName};uid={DatabaseUser};pwd={DatabasePassword};allowPublicKeyRetrieval={DatabaseAllowPublicKey};SslMode={DatabaseSslMode}";
    }
}