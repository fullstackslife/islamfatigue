// Validates every profile data file under src/content/profiles/ and every
// incident data file under src/content/incidents/.
// Runs before the build (npm run prebuild) and exits non-zero on any error.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { validateProfile } from '../src/schemas/profile.ts';
import { validateIncident } from '../src/schemas/incident.ts';

const PROFILES_DIR = join(process.cwd(), 'src/content/profiles');
const INCIDENTS_DIR = join(process.cwd(), 'src/content/incidents');

const errors = [];
let profileCount = 0;
let incidentCount = 0;

if (!existsSync(PROFILES_DIR)) {
  console.log('validate-content: src/content/profiles/ does not exist yet. No profiles validated.');
} else {
  const files = readdirSync(PROFILES_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort();

  if (files.length === 0) {
    console.log('validate-content: no profile files yet. No profiles validated.');
  } else {
    const seenSlugs = new Map();

    for (const file of files) {
      const fullPath = join(PROFILES_DIR, file);
      const expectedSlug = basename(file, '.json');
      let raw;

      try {
        raw = JSON.parse(readFileSync(fullPath, 'utf8'));
      } catch (error) {
        errors.push(`src/content/profiles/${file}: invalid JSON (${error.message})`);
        continue;
      }

      const result = validateProfile(raw);
      if (!result.success) {
        for (const message of result.errors) {
          errors.push(`src/content/profiles/${file}: ${message}`);
        }
        continue;
      }

      const profile = result.profile;

      let fileOk = true;

      if (profile.slug !== expectedSlug) {
        errors.push(
          `src/content/profiles/${file}: slug "${profile.slug}" must match the file name "${expectedSlug}"`,
        );
        fileOk = false;
      }

      if (seenSlugs.has(profile.slug)) {
        errors.push(
          `src/content/profiles/${file}: duplicate slug "${profile.slug}" also used in ${seenSlugs.get(profile.slug)}`,
        );
        fileOk = false;
      } else {
        seenSlugs.set(profile.slug, file);
      }

      if (fileOk) profileCount += 1;
    }
  }
}

if (!existsSync(INCIDENTS_DIR)) {
  console.log('validate-content: src/content/incidents/ does not exist yet. No incidents validated.');
} else {
  const files = readdirSync(INCIDENTS_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort();

  if (files.length === 0) {
    console.log('validate-content: no incident files yet. No incidents validated.');
  } else {
    const seenSlugs = new Map();
    const seenNumbers = new Map();

    for (const file of files) {
      const fullPath = join(INCIDENTS_DIR, file);
      const expectedSlug = basename(file, '.json');
      let raw;

      try {
        raw = JSON.parse(readFileSync(fullPath, 'utf8'));
      } catch (error) {
        errors.push(`src/content/incidents/${file}: invalid JSON (${error.message})`);
        continue;
      }

      const result = validateIncident(raw);
      if (!result.success) {
        for (const message of result.errors) {
          errors.push(`src/content/incidents/${file}: ${message}`);
        }
        continue;
      }

      const incident = result.incident;

      let fileOk = true;

      if (incident.slug !== expectedSlug) {
        errors.push(
          `src/content/incidents/${file}: slug "${incident.slug}" must match the file name "${expectedSlug}"`,
        );
        fileOk = false;
      }

      if (seenSlugs.has(incident.slug)) {
        errors.push(
          `src/content/incidents/${file}: duplicate slug "${incident.slug}" also used in ${seenSlugs.get(incident.slug)}`,
        );
        fileOk = false;
      } else {
        seenSlugs.set(incident.slug, file);
      }

      if (seenNumbers.has(incident.number)) {
        errors.push(
          `src/content/incidents/${file}: duplicate entry number ${incident.number} also used in ${seenNumbers.get(incident.number)}`,
        );
        fileOk = false;
      } else {
        seenNumbers.set(incident.number, file);
      }

      if (fileOk) incidentCount += 1;
    }
  }
}

if (errors.length > 0) {
  console.error(`validate-content failed with ${errors.length} error(s):`);
  for (const message of errors) {
    console.error(`  ${message}`);
  }
  process.exit(1);
}

console.log(
  `validate-content passed: ${profileCount} profile(s) and ${incidentCount} child indoctrination entr${incidentCount === 1 ? 'y' : 'ies'} validated.`,
);
