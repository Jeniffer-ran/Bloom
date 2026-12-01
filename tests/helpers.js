// Shared setup for API tests: rebuild the database, make an app, log in as a role.
const request = require('supertest');
const { resetDatabase } = require('../scripts/reset_db');

const PASSWORDS = { admin: 'Admin#2026', tutor: 'Tutor#2026', student: 'Student#2026' };

async function freshApp() {
  await resetDatabase();
  const { createApp } = require('../server/app');
  return createApp();
}

async function loginAs(app, role) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ username: role, password: PASSWORDS[role] });
  if (res.status !== 200) throw new Error(`Could not log in as ${role}: ${res.status} ${res.text}`);
  return agent;
}

async function closePool() {
  await require('../server/db').end();
}

module.exports = { request, freshApp, loginAs, closePool, PASSWORDS };
