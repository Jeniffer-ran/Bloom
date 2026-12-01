-- Least-privilege account for the web app.
-- It can read and change rows but cannot create, alter or drop tables,
-- so a bug or injection in the app cannot destroy the schema.
-- Change the password before deploying anywhere other than a dev machine:
--   ALTER USER 'sr_app'@'localhost' IDENTIFIED BY '<new password>';

CREATE USER IF NOT EXISTS 'sr_app'@'localhost' IDENTIFIED BY 'change_me';
CREATE USER IF NOT EXISTS 'sr_app'@'127.0.0.1' IDENTIFIED BY 'change_me';

GRANT SELECT, INSERT, UPDATE, DELETE ON school_reference.* TO 'sr_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON school_reference.* TO 'sr_app'@'127.0.0.1';
