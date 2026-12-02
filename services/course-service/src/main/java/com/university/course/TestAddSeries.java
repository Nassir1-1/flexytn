package com.university.course;

import java.sql.Connection;
import java.sql.DriverManager;

public class TestAddSeries {
    public static void main(String[] args) throws Exception {
        // Load the PostgreSQL driver explicitly
        Class.forName("org.postgresql.Driver");

        String url = "jdbc:postgresql://db.tzogyoylqszumrnopijw.supabase.co:5432/postgres?sslmode=require";
        String user = "postgres";
        String pass = "azizAZIZ15987";

        Connection conn = DriverManager.getConnection(url, user, pass);
        System.out.println("Connected successfully!");
        conn.close();
    }
}
