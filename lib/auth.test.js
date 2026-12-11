import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { hashPassword, verifyPassword, checkNewUser, createUser, login, userForToken, logout, can, visiblePlots, userCount, listUsers } from './auth.js';

test('password hashing', () => {
  const h = hashPassword('correct horse');
  assert.ok(verifyPassword('correct horse', h));
  assert.ok(!verifyPassword('wrong', h));
  assert.notEqual(hashPassword('same'), hashPassword('same')); // salted
});

test('input validation', () => {
  const ok = { username: 'somchai', name: 'Somchai', password: '12345678', role: 'worker', plots: ['A'] };
  assert.equal(checkNewUser(ok), null);
  assert.equal(checkNewUser({ ...ok, username: 'a b' }), 'badUsername');
  assert.equal(checkNewUser({ ...ok, password: 'short' }), 'badPassword');
  assert.equal(checkNewUser({ ...ok, role: 'admin' }), 'badRole');
  assert.equal(checkNewUser({ ...ok, plots: ['Z'] }), 'badPlots');
});

test('login, sessions and roles', () => {
  const db = openDb(':memory:');
  assert.equal(userCount(db), 0);
  createUser(db, { username: 'owner1', name: 'Owner', password: 'password1', role: 'owner', plots: [] });
  createUser(db, { username: 'worker1', name: 'Worker', password: 'password2', role: 'worker', plots: ['B'] });
  assert.equal(login(db, 'owner1', 'nope'), null);
  assert.equal(login(db, 'ghost', 'password1'), null);
  const s = login(db, 'WORKER1', 'password2'); // usernames are case-insensitive
  const u = userForToken(db, s.token);
  assert.equal(u.role, 'worker');
  assert.deepEqual(visiblePlots(u), ['B']);
  assert.ok(!can(u, 'settings') && !can(u, 'users'));
  const o = userForToken(db, login(db, 'owner1', 'password1').token);
  assert.deepEqual(visiblePlots(o), ['A', 'B', 'C']);
  assert.ok(can(o, 'users') && can({ role: 'manager' }, 'settings') && !can({ role: 'manager' }, 'users'));
  logout(db, s.token);
  assert.equal(userForToken(db, s.token), null);
  assert.equal(listUsers(db).length, 2);
});
