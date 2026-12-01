-- School Reference Library: the queries behind each user story (Iteration 3).
-- The app runs these through mysql2 prepared statements (server/articles.repo.js and server/auth.js).
-- Here the ? placeholders are replaced with @variables so each one can be tried in MySQL Workbench.

USE school_reference;

-- Q1 (US1) Subjects with article counts, for the sidebar
SELECT s.subject_id, s.subject_name, COUNT(a.article_id) AS article_count
  FROM subjects s
  LEFT JOIN articles a ON a.subject_id = s.subject_id
 GROUP BY s.subject_id, s.subject_name
 ORDER BY s.subject_name;

-- Q2 (US1) Article types, for the type filter and the form
SELECT type_id, type_name, detail_kind FROM article_types ORDER BY type_name;

-- Q3 (US1) Browse by subject, optionally narrowed by type
SET @subject_id = 1, @type_id = NULL;
SELECT a.article_id, a.title, s.subject_name, t.type_name, LEFT(a.about, 160) AS summary
  FROM articles a
  JOIN subjects s ON s.subject_id = a.subject_id
  JOIN article_types t ON t.type_id = a.type_id
 WHERE (@subject_id IS NULL OR a.subject_id = @subject_id)
   AND (@type_id IS NULL OR a.type_id = @type_id)
 ORDER BY a.title;

-- Q4 (US3) Search by keyword in the title. % and _ in the keyword are escaped with ! first.
SET @keyword = 'pyth';
SELECT a.article_id, a.title, s.subject_name, t.type_name
  FROM articles a
  JOIN subjects s ON s.subject_id = a.subject_id
  JOIN article_types t ON t.type_id = a.type_id
 WHERE a.title LIKE CONCAT('%', @keyword, '%') ESCAPE '!'
 ORDER BY a.title;

-- Q5 (US2) One article with its extra facts (only the table for its type has a row)
SET @article_id = 3;
SELECT a.article_id, a.title, a.about, s.subject_name, t.type_name, t.detail_kind,
       p.born, p.died, p.nationality, p.known_for, p.notable_work,
       w.year_made, w.medium, w.dimensions, w.location,
       d.year_released, d.designed_by, d.developer
  FROM articles a
  JOIN subjects s ON s.subject_id = a.subject_id
  JOIN article_types t ON t.type_id = a.type_id
  LEFT JOIN person_details p ON p.article_id = a.article_id
  LEFT JOIN artwork_details w ON w.article_id = a.article_id
  LEFT JOIN technology_details d ON d.article_id = a.article_id
 WHERE a.article_id = @article_id;

-- Q6 (US5) Find an active user and their role at login (password checked with bcrypt in Node)
SET @username = 'tutor';
SELECT u.user_id, u.username, u.full_name, u.password_hash, r.role_name
  FROM users u JOIN roles r ON r.role_id = u.role_id
 WHERE u.username = @username AND u.is_active = TRUE;

-- Q7 (US7) Add an article and its facts in one transaction
START TRANSACTION;
INSERT INTO articles (subject_id, type_id, title, about, created_by, updated_by)
VALUES (1, (SELECT type_id FROM article_types WHERE type_name = 'Painting'),
        'The Starry Night', 'Oil painting by Vincent van Gogh, painted in June 1889 at Saint-Remy.', 2, 2);
SET @new_id = LAST_INSERT_ID();
INSERT INTO artwork_details (article_id, year_made, medium, dimensions, location)
VALUES (@new_id, '1889', 'Oil on canvas', '73.7 cm x 92.1 cm', 'Museum of Modern Art, New York') AS incoming
ON DUPLICATE KEY UPDATE year_made = incoming.year_made, medium = incoming.medium,
                        dimensions = incoming.dimensions, location = incoming.location;
COMMIT;

-- Q8 (US8) Edit an article. Rows in detail tables for other types are removed in the same transaction.
START TRANSACTION;
UPDATE articles SET title = 'The Starry Night (1889)', updated_by = 2 WHERE article_id = @new_id;
DELETE FROM person_details WHERE article_id = @new_id;
DELETE FROM technology_details WHERE article_id = @new_id;
UPDATE artwork_details SET location = 'MoMA, New York' WHERE article_id = @new_id;
COMMIT;

-- Q9 (US6) Delete an article. ON DELETE CASCADE removes its detail row.
DELETE FROM articles WHERE article_id = @new_id;

-- Q10 Check: no detail rows are left without an article
SELECT 'person' AS kind, COUNT(*) AS orphans FROM person_details p
  LEFT JOIN articles a USING (article_id) WHERE a.article_id IS NULL
UNION ALL
SELECT 'artwork', COUNT(*) FROM artwork_details w
  LEFT JOIN articles a USING (article_id) WHERE a.article_id IS NULL
UNION ALL
SELECT 'technology', COUNT(*) FROM technology_details d
  LEFT JOIN articles a USING (article_id) WHERE a.article_id IS NULL;

-- Q11 Check: what the app account is allowed to do
SHOW GRANTS FOR 'sr_app'@'localhost';
