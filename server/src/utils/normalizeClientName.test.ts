import test from 'node:test';
import assert from 'node:assert/strict';
import { clientNameKey, normalizeClientName, pickDisplayName } from './normalizeClientName.js';

test('normalizeClientName trims whitespace', () => {
  assert.equal(normalizeClientName('  ABC COMPANY  '), 'ABC COMPANY');
});

test('normalizeClientName removes XXX prefix (case-insensitive)', () => {
  assert.equal(normalizeClientName('XXX - ABC COMPANY'), 'ABC COMPANY');
  assert.equal(normalizeClientName('xxx - ABC COMPANY'), 'ABC COMPANY');
  assert.equal(normalizeClientName('XxX-ABC COMPANY'), 'ABC COMPANY');
});

test('normalizeClientName preserves non-prefixed names', () => {
  assert.equal(normalizeClientName('ABC COMPANY'), 'ABC COMPANY');
});

test('normalizeClientName does not merge unrelated clients', () => {
  assert.notEqual(clientNameKey('ABC COMPANY'), clientNameKey('ABC COMPANY SERVICES'));
  assert.notEqual(clientNameKey('ORBIT ZML'), clientNameKey('ORBIT NETWORK'));
});

test('clientNameKey is case-insensitive', () => {
  assert.equal(clientNameKey('DinoSat'), clientNameKey('DINOSAT'));
  assert.equal(clientNameKey('xxx - dinosat'), clientNameKey('DINOSAT'));
});

test('pickDisplayName prefers non-prefixed name', () => {
  assert.equal(pickDisplayName(['XXX - ABC COMPANY', 'ABC COMPANY']), 'ABC COMPANY');
  assert.equal(pickDisplayName(['ABC COMPANY', 'XXX - ABC COMPANY']), 'ABC COMPANY');
});
