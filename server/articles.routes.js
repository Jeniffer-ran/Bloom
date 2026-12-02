const express = require("express");
const { requireAuth, requireRole } = require("./auth");
const repo = require("./articles.repo");
const { validateArticle } = require("./validate");

// Optional numeric filter from the query string: missing is fine, junk is not.
function optionalId(value, name) {
  if (value === undefined || value === "") return undefined;
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    const err = new Error(`${name} must be a positive whole number`);
    err.status = 400;
    throw err;
  }
  return id;
}

// Path ids must be digits only. MySQL would quietly turn "1abc" into 1 and show the wrong article.
function pathId(value) {
  if (!/^\d{1,10}$/.test(value) || Number(value) < 1) {
    const err = new Error("Article id must be a positive whole number");
    err.status = 400;
    throw err;
  }
  return Number(value);
}

const lookupsRouter = express.Router();

lookupsRouter.get("/subjects", requireAuth, async (req, res) => {
  res.json({ subjects: await repo.listSubjects() });
});

lookupsRouter.get("/types", requireAuth, async (req, res) => {
  res.json({ types: await repo.listTypes() });
});

const articlesRouter = express.Router();
articlesRouter.use(requireAuth);

// Longest keyword we accept. Titles are at most 150 characters.
const MAX_KEYWORD = 100;

// US1 browse by subject and/or type, US3 search by keyword in the title
articlesRouter.get("/", async (req, res) => {
  const subjectId = optionalId(req.query.subject, "subject");
  const typeId = optionalId(req.query.type, "type");
  // Trim so pasted text with spaces at the ends still matches.
  const keyword = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (keyword.length > MAX_KEYWORD) {
    return res.status(400).json({
      error: `Search words must be ${MAX_KEYWORD} characters or fewer`,
    });
  }
  res.json({
    articles: await repo.listArticles({ subjectId, typeId, keyword }),
  });
});

// US2: read one article
articlesRouter.get("/:id", async (req, res) => {
  const article = await repo.getArticle(pathId(req.params.id));
  if (!article) return res.status(404).json({ error: "Article not found" });
  res.json({ article });
});

// Turns known MySQL errors into messages the form can show.
function friendlyDbError(err) {
  if (err.code === "ER_DUP_ENTRY") {
    err.status = 409;
    err.message = "There is already an article with this title in that subject";
    err.fields = { title: err.message };
  } else if (
    err.code === "ER_NO_REFERENCED_ROW_2" ||
    err.code === "ER_NO_REFERENCED_ROW"
  ) {
    err.status = 400;
    err.message = "Unknown subject or article type";
    err.fields = {
      subjectId: "Choose a valid subject",
      typeId: "Choose a valid article type",
    };
  }
  return err;
}

function checked(req) {
  const { ok, value, fields } = validateArticle(req.body);
  if (!ok) {
    const err = new Error("Please fix the highlighted fields");
    err.status = 400;
    err.fields = fields;
    throw err;
  }
  return value;
}

// US7: tutors and admins add articles
articlesRouter.post("/", requireRole("tutor", "admin"), async (req, res) => {
  const input = checked(req);
  try {
    const id = await repo.createArticle(input, req.user.id);
    res.status(201).json({ article: await repo.getArticle(id) });
  } catch (err) {
    throw friendlyDbError(err);
  }
});

// US8: tutors and admins edit articles
articlesRouter.put("/:id", requireRole("tutor", "admin"), async (req, res) => {
  const id = pathId(req.params.id);
  const input = checked(req);
  try {
    const found = await repo.updateArticle(id, input, req.user.id);
    if (!found) return res.status(404).json({ error: "Article not found" });
    res.json({ article: await repo.getArticle(id) });
  } catch (err) {
    throw friendlyDbError(err);
  }
});

// US6: only admins remove articles.
articlesRouter.delete("/:id", requireRole("admin"), async (req, res) => {
  const articleId = pathId(req.params.id);
  const removed = await repo.deleteArticle(articleId);

  // Return 404 if the article does not exist.
  if (!removed) {
    return res.status(404).json({ error: "Article not found" });
  }

  return res.json({ ok: true });
});

module.exports = {
  lookupsRouter,
  articlesRouter,
  optionalId,
  pathId,
};
