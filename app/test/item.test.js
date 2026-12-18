// The Item model's rules, checked without a database.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Item = require('../models/Item');

test('an item needs a name', async () => {
  await assert.rejects(new Item({}).validate(), (err) => {
    assert.ok(err.errors.name, 'the error should be about name');
    return true;
  });
});

test('an item with a name is valid, and gets a creation date', async () => {
  const item = new Item({ name: 'from a test' });
  await item.validate();
  assert.ok(item.createdAt instanceof Date);
});
