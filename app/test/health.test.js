// The health routes, tested without a database: node --test runs this file.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const healthRoutes = require('../routes/healthRoutes');

let server;
let base;

before(async () => {
  const app = express();
  app.use('/', healthRoutes);
  server = app.listen(0);                       // any free port
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test('/version answers with the build version', async () => {
  const res = await fetch(`${base}/version`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { version: process.env.APP_VERSION || 'dev' });
});

test('/healthz is 503 while the database is down', async () => {
  const res = await fetch(`${base}/healthz`);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).status, 'database unavailable');
});
