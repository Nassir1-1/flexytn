-- Schema for the Course-Service (PostgreSQL).
-- Safe to re-run: only CREATE ... IF NOT EXISTS, nothing is dropped or altered.
-- NOTE: if you use an existing Supabase database, tables that already exist are left untouched.
-- The service assumes each table has an integer primary key column named "id".

CREATE TABLE IF NOT EXISTS series (
    id            SERIAL PRIMARY KEY,
    title         VARCHAR(255) NOT NULL,
    description   TEXT,
    genre         VARCHAR(100),
    release_year  INTEGER
);

CREATE TABLE IF NOT EXISTS season (
    id             SERIAL PRIMARY KEY,
    series_id      INTEGER NOT NULL REFERENCES series(id) ON DELETE CASCADE,
    season_number  INTEGER NOT NULL,
    release_year   INTEGER,
    UNIQUE (series_id, season_number)
);

CREATE TABLE IF NOT EXISTS episode (
    id                SERIAL PRIMARY KEY,
    season_id         INTEGER NOT NULL REFERENCES season(id) ON DELETE CASCADE,
    episode_number    INTEGER NOT NULL,
    title             VARCHAR(255) NOT NULL,
    duration_minutes  INTEGER,
    video_url         TEXT,
    UNIQUE (season_id, episode_number)
);

CREATE INDEX IF NOT EXISTS idx_season_series   ON season(series_id);
CREATE INDEX IF NOT EXISTS idx_episode_season  ON episode(season_id);
