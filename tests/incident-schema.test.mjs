import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateIncident } from '../src/schemas/incident.ts';

const INCIDENTS_DIR = join(process.cwd(), 'src/content/incidents');

function baseIncident(overrides = {}) {
  return {
    number: 99,
    slug: 'test-entry',
    title: 'Test entry',
    entryType: 'INCIDENT',
    dateText: 'January 1, 2027',
    place: 'Test place',
    country: 'Test country',
    countryCode: 'US',
    description: 'A factual description of a documented incident.',
    sources: [
      {
        name: 'Test source',
        url: 'https://example.org/report',
        archivedUrl: 'https://web.archive.org/web/20270101000000/https://example.org/report',
        archiveDate: '2027-01-01',
        verification: 'reporting verified',
      },
    ],
    lastVerified: '2027-01-01',
    ...overrides,
  };
}

test('every incident file in src/content/incidents passes the schema', () => {
  const files = readdirSync(INCIDENTS_DIR).filter((name) => name.endsWith('.json'));
  assert.ok(files.length > 0, 'expected incident files');
  for (const file of files) {
    const raw = JSON.parse(readFileSync(join(INCIDENTS_DIR, file), 'utf8'));
    const result = validateIncident(raw);
    assert.equal(result.success, true, `${file}: ${result.errors.join('; ')}`);
  }
});

test('source without an archive link fails', () => {
  const incident = baseIncident();
  delete incident.sources[0].archivedUrl;
  const result = validateIncident(incident);
  assert.equal(result.success, false);
  assert.ok(result.errors.some((message) => message.includes('archivedUrl')));
});

test('source without an archive date fails', () => {
  const incident = baseIncident();
  delete incident.sources[0].archiveDate;
  const result = validateIncident(incident);
  assert.equal(result.success, false);
  assert.ok(result.errors.some((message) => message.includes('archiveDate')));
});

test('non-http source link fails', () => {
  const incident = baseIncident();
  incident.sources[0].url = 'javascript:alert(1)';
  const result = validateIncident(incident);
  assert.equal(result.success, false);
});

test('local cross-reference source does not need a URL or archive', () => {
  const incident = baseIncident({
    entryType: 'ANCHOR',
    crossReference: 'INSTITUTIONS-MASTER.md, entry 1',
    sources: [
      {
        name: 'INSTITUTIONS-MASTER.md, entry 1 (local research file)',
        verification: 'cross-reference, local file',
      },
    ],
  });
  const result = validateIncident(incident);
  assert.equal(result.success, true, result.errors.join('; '));
});

test('anchor entry without crossReference fails', () => {
  const incident = baseIncident({ entryType: 'ANCHOR' });
  const result = validateIncident(incident);
  assert.equal(result.success, false);
});

test('contested entry must state that the translation is contested', () => {
  const incident = baseIncident({
    entryType: 'CONTESTED',
    description: 'A description without the required word.',
  });
  const result = validateIncident(incident);
  assert.equal(result.success, false);
  assert.ok(result.errors.some((message) => message.includes('contested')));
});

test('unknown entry type fails', () => {
  const incident = baseIncident({ entryType: 'OPINION' });
  const result = validateIncident(incident);
  assert.equal(result.success, false);
});

test('bad country code fails', () => {
  const incident = baseIncident({ countryCode: 'usa' });
  const result = validateIncident(incident);
  assert.equal(result.success, false);
});

test('media without a credit line or license fails', () => {
  const incident = baseIncident({
    media: {
      kind: 'photograph',
      src: '/images/collected/raqqa-after-isis-sdf-street-2017.jpg',
      alt: 'Alt text',
      caption: 'Caption',
      credit: '',
      license: 'Public domain',
    },
  });
  const result = validateIncident(incident);
  assert.equal(result.success, false);
});

test('media paths outside /images/ fail', () => {
  const incident = baseIncident({
    media: {
      kind: 'photograph',
      src: 'https://example.org/photo.jpg',
      alt: 'Alt text',
      caption: 'Caption',
      credit: 'Credit',
      license: 'Public domain',
    },
  });
  const result = validateIncident(incident);
  assert.equal(result.success, false);
});
