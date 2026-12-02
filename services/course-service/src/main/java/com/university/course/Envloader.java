package com.university.course;

import java.io.File;
import java.io.FileInputStream;
import java.util.Properties;

public class Envloader {

    private static final Properties env = new Properties();

    static {
        try {
            File file = new File(".env");
            if (file.exists()) {
                try (FileInputStream fis = new FileInputStream(file)) {
                    env.load(fis);
                }
            } else {
                System.out.println("Warning: .env file not found");
            }
        } catch (Exception e) {
            System.out.println("Error loading .env file: " + e.getMessage());
        }
    }

    public static String get(String key) {
        return env.getProperty(key);
    }
}
