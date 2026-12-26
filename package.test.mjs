import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

test('live-money and yield routes are not implemented', () => {
  for (const forbidden of ['/api/deposit', '/api/withdraw', '/api/claim', '/api/accrue', '/api/blockchain']) assert.equal(server.includes(`'${forbidden}'`), false, `${forbidden} must not be present`);
  assert.match(server, /realMoneyEnabled:false/);
});
test('database enforces unique usernames and emails', () => {
  assert.match(schema, /username VARCHAR\(32\) NOT NULL UNIQUE/);
  assert.match(schema, /email VARCHAR\(254\) NOT NULL UNIQUE/);
});
test('plan catalogue stores demo bounds and has no return-rate column', () => {
  assert.match(schema, /min_demo_units/);
  assert.match(schema, /max_demo_units/);
  assert.doesNotMatch(schema, /daily_rate|apy|roi|yield_rate/i);
});
test('user interface explicitly warns that it is a sandbox', () => {
  assert.match(html, /SANDBOX ONLY/);
  assert.match(html, /does not accept deposits/);
  assert.match(html, /no monetary value/i);
});
test('admin bootstrap does not hardcode a password', () => {
  assert.match(server, /env\.ADMIN_PASSWORD/);
  assert.doesNotMatch(server, /Asics@1807|p2pdesk-super-secure/);
});
