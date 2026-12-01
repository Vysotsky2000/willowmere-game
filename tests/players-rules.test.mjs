import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import badges from '../badges/progress.js';

test('the Players write rules accept exactly the Badge Book catalog', () => {
  const rules = JSON.parse(readFileSync(new URL('../players/database.rules.json',import.meta.url)));
  const validation = rules.rules.players.$uid.achievements.$id['.validate'];
  const ids = validation.match(/\$id\.matches\(\/\^\(([^)]+)\)\$\//)?.[1];
  assert.ok(ids, 'Expected a closed badge ID allowlist');
  assert.deepEqual(ids.split('|').sort(), badges.catalog.map(badge => badge.id).sort());
});
