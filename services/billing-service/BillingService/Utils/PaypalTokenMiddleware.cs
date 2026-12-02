using Microsoft.AspNetCore.Http;
using System.Threading.Tasks;

namespace BillingService.Middleware
{
    public class PaypalTokenValidationMiddleware
    {
        private readonly RequestDelegate _next;

        public PaypalTokenValidationMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            var path = context.Request.Path.Value?.ToLower() ?? "";

            // Skip validation for PayPal callback endpoints
            if (path.Contains("/paypal-success") || 
                path.Contains("/paypal-cancel") ||
                path.Contains("/api/paypal/paypal-success") ||
                path.Contains("/api/paypal/paypal-cancel"))
            {
                await _next(context);
                return;
            }

            // Skip validation for SOAP endpoint (if needed)
            if (path.Contains("/billingservice.svc"))
            {
                await _next(context);
                return;
            }

            // For all other endpoints, validate the token
            if (path.StartsWith("/api/paypal"))
            {
                // Check for X-Partner-Email header
                if (!context.Request.Headers.ContainsKey("X-Partner-Email"))
                {
                    context.Response.StatusCode = 401;
                    await context.Response.WriteAsync("X-Partner-Email header is required");
                    return;
                }

                // Check for Authorization header
                if (!context.Request.Headers.ContainsKey("Authorization"))
                {
                    context.Response.StatusCode = 401;
                    await context.Response.WriteAsync("Authorization header is required");
                    return;
                }

                var authHeader = context.Request.Headers["Authorization"].ToString();
                if (!authHeader.StartsWith("Bearer "))
                {
                    context.Response.StatusCode = 401;
                    await context.Response.WriteAsync("Invalid Authorization header format");
                    return;
                }
            }

            await _next(context);
        }
    }

    public static class PaypalTokenValidationMiddlewareExtensions
    {
        public static IApplicationBuilder UsePaypalTokenValidation(this IApplicationBuilder builder)
        {
            return builder.UseMiddleware<PaypalTokenValidationMiddleware>();
        }
    }
}