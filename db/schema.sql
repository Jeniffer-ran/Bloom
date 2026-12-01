-- School Reference Library: database structure (Iteration 2)
-- MySQL 8.0 or later. Run as an account that can create databases.

DROP DATABASE IF EXISTS school_reference;
CREATE DATABASE school_reference
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;   -- case and accent insensitive, so "musee" finds "Musée"

USE school_reference;

-- Lookup tables ---------------------------------------------------------

CREATE TABLE roles (
  role_id    TINYINT UNSIGNED PRIMARY KEY,
  role_name  VARCHAR(20) NOT NULL UNIQUE
);

CREATE TABLE subjects (
  subject_id    TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_name  VARCHAR(30) NOT NULL UNIQUE
);

-- detail_kind says which detail table (if any) holds the extra facts for this type
CREATE TABLE article_types (
  type_id      SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type_name    VARCHAR(40) NOT NULL UNIQUE,
  detail_kind  ENUM('person', 'artwork', 'technology', 'none') NOT NULL DEFAULT 'none'
);

-- People who can sign in --------------------------------------------------

CREATE TABLE users (
  user_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username       VARCHAR(40)  NOT NULL UNIQUE,
  full_name      VARCHAR(80)  NOT NULL,
  password_hash  CHAR(60)     NOT NULL,           -- bcrypt hash, never the password
  role_id        TINYINT UNSIGNED NOT NULL,
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (role_id)
);

-- Articles ----------------------------------------------------------------

CREATE TABLE articles (
  article_id  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subject_id  TINYINT UNSIGNED  NOT NULL,
  type_id     SMALLINT UNSIGNED NOT NULL,
  title       VARCHAR(150) NOT NULL,
  about       TEXT         NOT NULL,
  created_by  INT UNSIGNED NULL,
  updated_by  INT UNSIGNED NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_article_title UNIQUE (subject_id, title),
  CONSTRAINT fk_articles_subject FOREIGN KEY (subject_id) REFERENCES subjects (subject_id),
  CONSTRAINT fk_articles_type    FOREIGN KEY (type_id)    REFERENCES article_types (type_id),
  CONSTRAINT fk_articles_creator FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE SET NULL,
  CONSTRAINT fk_articles_editor  FOREIGN KEY (updated_by) REFERENCES users (user_id) ON DELETE SET NULL,
  INDEX idx_articles_type (type_id),
  INDEX idx_articles_title (title)
);

-- Extra facts that only some article types have. One row per article at most.
-- Dates are text because the source has values such as "4th century BC" and "1503-1506".

CREATE TABLE person_details (
  article_id    INT UNSIGNED PRIMARY KEY,
  born          VARCHAR(30)  NULL,
  died          VARCHAR(30)  NULL,
  nationality   VARCHAR(40)  NULL,
  known_for     VARCHAR(200) NULL,
  notable_work  VARCHAR(200) NULL,
  CONSTRAINT fk_person_article FOREIGN KEY (article_id) REFERENCES articles (article_id) ON DELETE CASCADE
);

CREATE TABLE artwork_details (
  article_id  INT UNSIGNED PRIMARY KEY,
  year_made   VARCHAR(20)  NULL,
  medium      VARCHAR(80)  NULL,
  dimensions  VARCHAR(40)  NULL,
  location    VARCHAR(120) NULL,
  CONSTRAINT fk_artwork_article FOREIGN KEY (article_id) REFERENCES articles (article_id) ON DELETE CASCADE
);

CREATE TABLE technology_details (
  article_id     INT UNSIGNED PRIMARY KEY,
  year_released  VARCHAR(20)  NULL,
  designed_by    VARCHAR(120) NULL,
  developer      VARCHAR(120) NULL,
  CONSTRAINT fk_technology_article FOREIGN KEY (article_id) REFERENCES articles (article_id) ON DELETE CASCADE
);

-- Fixed lookup values -----------------------------------------------------

INSERT INTO roles (role_id, role_name) VALUES (1, 'admin'), (2, 'tutor'), (3, 'student');
