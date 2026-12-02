package com.university.course;

import java.io.File;
import java.io.FileInputStream;
import java.util.Properties;

/**
 * Configuration loader.
 * Priority: real environment variables (Docker / shell) first, then a local ".env" file
 * (local development only). Values are never printed.
 */
public class Envloader {

    private static final Properties fileEnv = new Properties();

    static {
        File file = new File(".env");
        if (file.exists()) {
            try (FileInputStream fis = new FileInputStream(file)) {
                fileEnv.load(fis);
            } catch (Exception e) {
                System.err.println("Could not read local .env file: " + e.getClass().getSimpleName());
            }
        }
    }

    private static String clean(String value) {
        if (value == null) return null;
        String v = value.trim();
        if (v.length() >= 2
                && ((v.startsWith("\"") && v.endsWith("\"")) || (v.startsWith("'") && v.endsWith("'")))) {
            v = v.substring(1, v.length() - 1);
        }
        return v.isEmpty() ? null : v;
    }

    /** Returns the value, or null when it is not defined anywhere. */
    public static String get(String key) {
        String fromEnv = clean(System.getenv(key));
        if (fromEnv != null) return fromEnv;
        return clean(fileEnv.getProperty(key));
    }

    public static String get(String key, String defaultValue) {
        String v = get(key);
        return v != null ? v : defaultValue;
    }

    /** Returns the value or fails with a clear message (the value itself is never printed). */
    public static String require(String key) {
        String v = get(key);
        if (v == null) {
            throw new IllegalStateException("Missing required configuration: " + key
                    + " (set it as an environment variable or in services/course-service/.env)");
        }
        return v;
    }
}
