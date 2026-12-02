package com.university.course;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import java.nio.charset.StandardCharsets;
import java.security.Key;

public class JWTUtil {

    private static final String SECRET = Envloader.get("JWT_SECRET");
    private static final Key SIGNING_KEY;

    static {
        if (SECRET == null || SECRET.isEmpty()) {
            throw new RuntimeException("JWT_SECRET not loaded from .env");
        } else {
            System.out.println("✓ JWT_SECRET loaded successfully (length: " + SECRET.length() + ")");
        }
        SIGNING_KEY = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
    }

    public static Claims validateToken(String token) {
        if (token == null || token.trim().isEmpty()) {
            throw new RuntimeException("Token cannot be null or empty");
        }
        try {
            Claims claims = Jwts.parserBuilder()
                       .setSigningKey(SIGNING_KEY)
                       .build()
                       .parseClaimsJws(token.trim())
                       .getBody();
            System.out.println("✓ Token validated successfully");
            return claims;
        } catch (Exception e) {
            System.err.println("✗ Token validation failed: " + e.getMessage());
            throw new RuntimeException("Invalid token: " + e.getMessage(), e);
        }
    }

    public static boolean isAdmin(String token) {
        Claims claims = validateToken(token);
        String role = claims.get("role", String.class);
        return "ADMIN".equalsIgnoreCase(role);
    }

    public static String getUserId(String token) {
        return validateToken(token).getSubject();
    }
}