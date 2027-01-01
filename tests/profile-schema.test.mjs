// Schema tests for src/schemas/profile.ts. Run with `npm test`.

import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProfile } from '../src/schemas/profile.ts';

const baseProfile = () => ({
  slug: 'example-organization',
  kind: 'organization',
  name: { display: 'Example Organization' },
  aliases: [],
  family: 'other',
  region: 'Global',
  categories: ['state-department-fto'],
  summary:
    'Example Organization is an organization in the Other family, designated by the United States as a Foreign Terrorist Organization.',
  designations: [
    {
      government: 'United States',
      list: 'Foreign Terrorist Organizations (State Department)',
      date: '2020-01-02',
      sourceUrl: 'https://www.state.gov/foreign-terrorist-organizations/',
    },
  ],
  evidence: [
    {
      type: 'government-designation',
      date: '2026-12-21',
      publisher: 'U.S. Department of State',
      quote: 'Date Implemented: January 2, 2020 | Name: Example Organization',
      sourceUrl: 'https://www.state.gov/foreign-terrorist-organizations/',
      archivedUrl:
        'https://web.archive.org/web/20261229175321/https://www.state.gov/foreign-terrorist-organizations/',
      archiveDate: '2026-12-29',
      context: 'Exact table row from the State Department Foreign Terrorist Organizations page.',
    },
  ],
  status: 'designated',
  lastVerified: '2026-12-31',
});

const clone = () => structuredClone(baseProfile());

test('a valid designated profile passes', () => {
  const result = validateProfile(clone());
  assert.equal(result.success, true, result.errors.join('; '));
});

test('a designated profile with no designations fails', () => {
  const profile = clone();
  profile.status = 'designated';
  profile.designations = [];
  const result = validateProfile(profile);
  assert.equal(result.success, false);
  assert.ok(
    result.errors.some((message) => message.includes('designations')),
    `expected a designations error, got: ${result.errors.join('; ')}`,
  );
});

test('a delisted profile with no designations passes', () => {
  const profile = clone();
  profile.status = 'delisted';
  profile.designations = [];
  const result = validateProfile(profile);
  assert.equal(result.success, true, result.errors.join('; '));
});

test('an active profile with no designations passes', () => {
  const profile = clone();
  profile.status = 'active';
  profile.designations = [];
  const result = validateProfile(profile);
  assert.equal(result.success, true, result.errors.join('; '));
});

test('a javascript: URL is rejected in every link field', () => {
  const cases = [
    ['evidence.sourceUrl', (p) => (p.evidence[0].sourceUrl = 'javascript:alert(1)')],
    ['evidence.archivedUrl', (p) => (p.evidence[0].archivedUrl = 'javascript:alert(1)')],
    ['designations.sourceUrl', (p) => (p.designations[0].sourceUrl = 'javascript:alert(1)')],
    ['evidence.sourceUrl data:', (p) => (p.evidence[0].sourceUrl = 'data:text/html,<p>x</p>')],
    ['evidence.archivedUrl ftp:', (p) => (p.evidence[0].archivedUrl = 'ftp://example.org/file')],
  ];
  for (const [label, mutate] of cases) {
    const profile = clone();
    mutate(profile);
    const result = validateProfile(profile);
    assert.equal(result.success, false, `${label} should be rejected`);
    assert.ok(
      result.errors.some((message) => message.includes('http:// or https://')),
      `${label} should report the scheme error, got: ${result.errors.join('; ')}`,
    );
  }
});

test('http:// and https:// URLs are accepted', () => {
  const profile = clone();
  profile.evidence[0].sourceUrl = 'http://example.org/source';
  profile.evidence[0].archivedUrl = 'https://web.archive.org/web/2026/http://example.org/source';
  profile.designations[0].sourceUrl = 'https://example.org/list';
  const result = validateProfile(profile);
  assert.equal(result.success, true, result.errors.join('; '));
});

test('missing evidence date, source link, archived link, or archive date fails', () => {
  for (const field of ['date', 'sourceUrl', 'archivedUrl', 'archiveDate']) {
    const profile = clone();
    delete profile.evidence[0][field];
    const result = validateProfile(profile);
    assert.equal(result.success, false, `missing evidence.${field} should fail`);
  }
});

test('missing designation government or date fails', () => {
  for (const field of ['government', 'date', 'list']) {
    const profile = clone();
    delete profile.designations[0][field];
    const result = validateProfile(profile);
    assert.equal(result.success, false, `missing designations.${field} should fail`);
  }
});

test('a non-English evidence entry without translation fields fails', () => {
  const profile = clone();
  profile.evidence[0].language = 'ar';
  profile.evidence[0].quote = 'نص عربي';
  const result = validateProfile(profile);
  assert.equal(result.success, false);
  for (const field of ['originalText', 'translation', 'verificationSource', 'verificationMethod']) {
    assert.ok(
      result.errors.some((message) => message.includes(`${field}:`)),
      `expected a ${field} error, got: ${result.errors.join('; ')}`,
    );
  }
});

test('private data keys fail at any level', () => {
  for (const key of ['homeAddress', 'phone', 'familyMembers', 'personalEmail', 'dateOfBirth']) {
    const profile = clone();
    profile[key] = 'private value';
    const result = validateProfile(profile);
    assert.equal(result.success, false, `${key} should be rejected`);
  }
});

test('a quote over 300 characters fails and 300 passes', () => {
  const ok = clone();
  ok.evidence[0].quote = 'a'.repeat(300);
  assert.equal(validateProfile(ok).success, true);

  const tooLong = clone();
  tooLong.evidence[0].quote = 'a'.repeat(301);
  const result = validateProfile(tooLong);
  assert.equal(result.success, false);
  assert.ok(result.errors.some((message) => message.includes('300')));
});
