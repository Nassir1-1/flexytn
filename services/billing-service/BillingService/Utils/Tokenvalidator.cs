using System;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace BillingService.Utils
{
    public static class TokenValidator
    {
        // Use EnvLoader to get the secret directly
        public static ClaimsPrincipal Validate(string token)
        {
            if (string.IsNullOrWhiteSpace(token))
                throw new ArgumentException("Token is empty");

            var secretKey = EnvLoader.PartnerSecret;
            var keyBytes = Encoding.UTF8.GetBytes(secretKey);

            var tokenHandler = new JwtSecurityTokenHandler();
            var validationParameters = new TokenValidationParameters
            {
                ValidateIssuer = false,
                ValidateAudience = false,
                ValidateLifetime = false, // you can set to false if testing
                ClockSkew = TimeSpan.Zero,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(keyBytes),
                RequireSignedTokens = true
            };

            var principal = tokenHandler.ValidateToken(token, validationParameters, out var validatedToken);

            if (validatedToken is not JwtSecurityToken jwt ||
                jwt.Header.Alg != SecurityAlgorithms.HmacSha256)
            {
                throw new SecurityTokenException("Invalid token algorithm");
            }

            return principal;
        }

        // Extract email from Bearer token header
        public static string ExtractEmailFromAuthorizationHeader(string authorizationHeader)
        {
            if (string.IsNullOrWhiteSpace(authorizationHeader))
                throw new SecurityTokenException("Authorization header is missing");

            if (!authorizationHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                throw new SecurityTokenException("Invalid Authorization header format");

            var token = authorizationHeader.Substring("Bearer ".Length).Trim();

            var principal = Validate(token);

            var email = principal.FindFirst(ClaimTypes.Email)?.Value
                        ?? principal.FindFirst("sub")?.Value
                        ?? principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
                        ?? throw new SecurityTokenException("Email claim not found in token");

            return email;
        }
    }
}