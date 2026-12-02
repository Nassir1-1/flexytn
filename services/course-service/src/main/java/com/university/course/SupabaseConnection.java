package com.university.course;

import org.jdbi.v3.core.Jdbi;

public class SupabaseConnection {

    public static Jdbi getJdbi() {
        String url = Envloader.get("DB_URL");
        String user = Envloader.get("DB_USER");
        String pass = Envloader.get("DB_PASS");

        try {
            Class.forName("org.postgresql.Driver");
            return Jdbi.create(url, user, pass);
        } catch (ClassNotFoundException e) {
            e.printStackTrace();
            return null;
        }
    }
}
