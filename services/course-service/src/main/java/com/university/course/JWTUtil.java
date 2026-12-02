package com.university.course;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import java.nio.charset.StandardCharsets;
import java.security.Key;

/**
 * Validates the HS256 JWT issued by the Auth-Service.
 * JWT_SECRET must be exactly the same value as the Auth-Service ACCESS_TOKEN.
 * The key is built like the Auth-Service does: Keys.hmacShaKeyFor(secret.getBytes()).
 */
public class JWTUtil {

    private static Key signingKey;

    private static synchronized Key key() {
        if (signingKey == null) {
            String secret = Envloader.require("JWT_SECRET");
            signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        }
        return signingKey;
    }

    /** Fails fast at startup when JWT_SECRET is missing or too short (HS256 needs 32+ bytes). */
    public static void init() {
        key();
    }

    public static Claims validateToken(String token) {
        if (token == null || token.trim().isEmpty()) {
            throw new SecurityException("Unauthorized: token is required");
        }
        try {
            return Jwts.parserBuilder()
                    .setSigningKey(key())
                    .build()
                    .parseClaimsJws(token.trim())   // checks signature, HS256 and expiry (if present)
                    .getBody();
        } catch (JwtException | IllegalArgumentException e) {
            // Generic message: never echo the token or the secret.
            throw new SecurityException("Unauthorized: invalid or expired token");
        }
    }

    public static boolean isAdmin(String token) {
        String role = validateToken(token).get("role", String.class);
        return "ADMIN".equalsIgnoreCase(role);
    }

    public static String getUserId(String token) {
        return validateToken(token).getSubject();
    }
}
