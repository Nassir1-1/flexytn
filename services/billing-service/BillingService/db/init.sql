-- Schema for the Billing-Service (MySQL), inferred from the SQL in BillingServiceImpl.cs.
-- Safe to re-run: CREATE TABLE IF NOT EXISTS only. For an existing database, compare with your real schema first.

CREATE TABLE IF NOT EXISTS users (
    email       VARCHAR(255) NOT NULL PRIMARY KEY,
    username    VARCHAR(255),
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS subscriptions (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    email       VARCHAR(255) NOT NULL,
    plan        VARCHAR(100) NOT NULL,
    status      VARCHAR(20)  NOT NULL,
    start_date  DATETIME     NOT NULL,
    end_date    DATETIME     NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sub_email (email),
    CONSTRAINT fk_sub_user FOREIGN KEY (email) REFERENCES users(email)
);
