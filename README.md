# School Reference Library

IT6037 Data Access and Management project, Team Bloom: Himani Thapa Magar, Jyoti Singh, Ran Tominaga and Varinderjit Singh.

A MySQL database of reference articles for school students in three subjects (Arts, Mathematics, Technology), with a single page web app on top. Articles can be biographies, artworks, theorems, algorithms or technologies, and each type keeps its own extra facts.

| Role    | Can do                                                                       |
| ------- | ---------------------------------------------------------------------------- |
| Student | Browse articles by subject and type, search titles by keyword, read articles |
| Tutor   | Everything a student can, plus add and edit articles                         |
| Admin   | Everything a tutor can, plus delete articles                                 |

## What you need

- Node.js 20.12 or later
- MySQL Server 8.0 or later (built and tested on 8.4) and MySQL Workbench if you want to look at the data

## Setup

1. Install packages:
   ```
   npm install
   ```
2. Copy `.env.example` to `.env`. Set `DB_PORT` to your MySQL port, `DB_ADMIN_PASSWORD` to your root password, and `JWT_SECRET` to any long random string.
3. Build the database, load the sample data and create the app account:
   ```
   npm run db:reset
   ```
   This runs `db/schema.sql`, `db/seed.sql`, `db/users_seed.sql` and `db/app_user.sql` in that order. You can also run those four files yourself in Workbench.
4. Start the app and open http://localhost:3000
   ```
   npm start
   ```

## Demo accounts

| Username | Password     | Role    |
| -------- | ------------ | ------- |
| admin    | Admin#2026   | admin   |
| tutor    | Tutor#2026   | tutor   |
| student  | Student#2026 | student |

These are test accounts for marking only. The database stores bcrypt hashes, not these passwords.

## Tests

```
npm test
```

The tests rebuild the database first, so do not point `.env` at data you want to keep. There are 60 tests across six files, one per user story group:

| File                           | Covers                                                                 | Owner       |
| ------------------------------ | ---------------------------------------------------------------------- | ----------- |
| `tests/database.test.js`       | Iteration 2: tables, sample data import, cascade delete, unique titles | Jyoti       |
| `tests/auth.test.js`           | US5 login, cookie flags, roles, forged tokens                          | Ran         |
| `tests/browse.test.js`         | US1 browse by subject and type, US2 article page                       | Himani      |
| `tests/search.test.js`         | US3 keyword search, SQL injection strings, wildcards                   | Jyoti       |
| `tests/articles.write.test.js` | US7 add and US8 edit, validation, transactions                         | Varinderjit |
| `tests/delete.test.js`         | US6 admin delete, permission checks                                    | Ran         |

## Project layout

```
db/
  schema.sql          tables, keys and constraints
  seed.sql            sample data (generated from db/source/*.xlsx)
  users_seed.sql      demo accounts with bcrypt hashes (generated)
  app_user.sql        least-privilege MySQL account for the app
  queries.sql         every query the app uses, runnable in Workbench
scripts/
  import_sample.js    spreadsheet -> seed.sql   (npm run db:import)
  create_users.js     demo users -> users_seed.sql   (npm run db:users)
  reset_db.js         rebuild everything   (npm run db:reset)
server/
  app.js              Express app: security headers, JSON, routes, error handler
  auth.js             login, logout, requireAuth, requireRole
  articles.repo.js    all article SQL
  articles.routes.js  REST endpoints
  validate.js         input checks for add and edit
public/
  index.html          the single page
  js/                 core (router, api, el), auth, browse, search, form, delete
tests/                node:test + supertest
```

## API

All routes need a login except `POST /api/auth/login`.
All routes require authentication except POST /api/auth/login and POST /api/auth/logout.

| Method | Path                            | Who          | Purpose                         |
| ------ | ------------------------------- | ------------ | ------------------------------- |
| POST   | /api/auth/login                 | anyone       | Log in, sets an httpOnly cookie |
| POST   | /api/auth/logout                | anyone       | Clear the cookie                |
| GET    | /api/auth/me                    | logged in    | Current user                    |
| GET    | /api/subjects                   | logged in    | Subjects with article counts    |
| GET    | /api/types                      | logged in    | Article types                   |
| GET    | /api/articles?subject=&type=&q= | logged in    | Browse and search               |
| GET    | /api/articles/:id               | logged in    | One article with its facts      |
| POST   | /api/articles                   | tutor, admin | Add                             |
| PUT    | /api/articles/:id               | tutor, admin | Edit                            |
| DELETE | /api/articles/:id               | admin        | Delete                          |

## Security notes

- Every SQL value goes through a `?` placeholder. Table names only come from a fixed list in the code.
- Passwords are hashed with bcrypt (cost 12). Login answers the same way for a wrong password and an unknown user.
- The login token sits in an httpOnly, SameSite=Strict cookie and expires after two hours.
- Roles are checked on the server for every write. The UI hides buttons as well, but that is only for convenience.
- The app connects as `sr_app`, which can read and change rows but cannot create or drop tables. Change its password with `ALTER USER` before using this anywhere other than a dev machine.
- Helmet sets a Content Security Policy and other security headers. The page builds HTML with `textContent`, never `innerHTML`.
- Login is limited to 10 tries per 15 minutes per IP address.

## How to Run

Follow these steps to open and run the Bloom application locally.

### 1. Open the Project

1. Download the Bloom project files from GitHub.
2. Extract the ZIP file.
3. Open Visual Studio Code.
4. Select **File → Open Folder**.
5. Select the `Bloom` folder.
6. Open the integrated terminal (**Terminal → New Terminal**).

Make sure you have opened the main project folder containing `package.json`.

### 2. Prerequisites

Make sure the following software is installed:

- Node.js 20.12 or later
- npm
- MySQL Server 8.0 or later
- Visual Studio Code

### 3. Install Dependencies

Run the following command in the VS Code terminal:

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file by copying `.env.example`:

```bash
cp .env.example .env
```

Open the `.env` file and configure the required database connection settings and `JWT_SECRET`.

**Note:** Do not upload or share your `.env` file on GitHub.

### 5. Start MySQL

Make sure your MySQL Server is running before setting up the database.

### 6. Set Up the Database

Run the following command:

```bash
npm run db:reset
```

### 7. Start the Application

Run:

```bash
npm start
```

### 8. Access the Application

Open your web browser and visit:

http://localhost:3000

### 9. Stop the Application

To stop the server, press `Control + C` in the terminal.
