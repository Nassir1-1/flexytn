package com.university.course;

import org.jdbi.v3.core.Jdbi;

/** Creates the JDBI handle from DB_URL / DB_USER / DB_PASS (works with Supabase or any PostgreSQL). */
public class SupabaseConnection {

    public static Jdbi getJdbi() {
        String url = Envloader.require("DB_URL");
        String user = Envloader.require("DB_USER");
        String pass = Envloader.require("DB_PASS");
        try {
            Class.forName("org.postgresql.Driver");
            return Jdbi.create(url, user, pass);
        } catch (ClassNotFoundException e) {
            throw new IllegalStateException("PostgreSQL driver not found", e);
        }
    }
}
