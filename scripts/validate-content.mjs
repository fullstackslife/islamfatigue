// Validates every profile data file under src/content/profiles/.
// Runs before the build (npm run prebuild) and exits non-zero on any error.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { validateProfile } from '../src/schemas/profile.ts';

const PROFILES_DIR = join(process.cwd(), 'src/content/profiles');

if (!existsSync(PROFILES_DIR)) {
  console.log('validate-content: src/content/profiles/ does not exist yet. No profiles validated.');
  process.exit(0);
}

const files = readdirSync(PROFILES_DIR)
  .filter((name) => name.endsWith('.json'))
  .sort();

if (files.length === 0) {
  console.log('validate-content: no profile files yet. No profiles validated.');
  process.exit(0);
}

const errors = [];
const seenSlugs = new Map();
let validCount = 0;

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

  if (profile.slug !== expectedSlug) {
    errors.push(
      `src/content/profiles/${file}: slug "${profile.slug}" must match the file name "${expectedSlug}"`,
    );
  }

  if (seenSlugs.has(profile.slug)) {
    errors.push(
      `src/content/profiles/${file}: duplicate slug "${profile.slug}" also used in ${seenSlugs.get(profile.slug)}`,
    );
  } else {
    seenSlugs.set(profile.slug, file);
  }

  if (errors.length === 0 || result.success) {
    validCount += 1;
  }
}

if (errors.length > 0) {
  console.error(`validate-content failed with ${errors.length} error(s):`);
  for (const message of errors) {
    console.error(`  ${message}`);
  }
  process.exit(1);
}

console.log(`validate-content passed: ${validCount} profile(s) validated.`);
