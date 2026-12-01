const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const auth = require('./auth');
const { lookupsRouter, articlesRouter } = require('./articles.routes');

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(express.json({ limit: '50kb' }));
  app.use(cookieParser());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', auth.router);
  app.use('/api', lookupsRouter);
  app.use('/api/articles', articlesRouter);

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // Last stop for errors. Only messages marked as safe reach the browser.
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({
      error: status < 500 && err.expose !== false ? err.message : 'Something went wrong on the server',
      ...(err.fields ? { fields: err.fields } : {}),
    });
  });

  return app;
}

module.exports = { createApp };
