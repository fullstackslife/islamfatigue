import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FAMILIES,
  FAMILY_LABELS,
  profileSchema,
  type FamilyKey,
  type Profile,
  type ProfileKind,
} from '../schemas/profile';

const PROFILES_DIR = join(process.cwd(), 'src/content/profiles');

// Cache only in production builds. In dev, re-read the catalog files on every
// call so edits to src/content/profiles/ show up without a restart.
const isDev = Boolean(import.meta.env?.DEV);

let cache: Profile[] | null = null;

export function familyLabel(family: FamilyKey): string {
  return FAMILY_LABELS[family];
}

export function familyOrder(): readonly FamilyKey[] {
  return FAMILIES;
}

let slugFiles: string[] | null = null;

function loadProfiles(): Profile[] {
  if (!isDev && cache) return cache;

  if (isDev || !slugFiles) {
    slugFiles = readdirSync(PROFILES_DIR)
      .filter((name) => name.endsWith('.json'))
      .sort();
  }

  const profiles = slugFiles.map((file) => {
    const raw = JSON.parse(readFileSync(join(PROFILES_DIR, file), 'utf8'));
    const result = profileSchema.safeParse(raw);
    if (!result.success) {
      const details = result.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid profile file ${file}: ${details}`);
    }
    return result.data;
  });

  profiles.sort((a, b) => a.name.display.localeCompare(b.name.display));
  if (!isDev) cache = profiles;
  return profiles;
}

export function getAllProfiles(): Profile[] {
  return loadProfiles();
}

export function getProfilesByKind(kind: ProfileKind): Profile[] {
  return loadProfiles().filter((profile) => profile.kind === kind);
}

export function profileHref(profile: Profile): string {
  const base = profile.kind === 'organization' ? '/organizations' : '/individuals';
  return `${base}/${profile.slug}/`;
}

export function uniqueValues(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function catalogsFor(profiles: Profile[]): {
  families: { value: FamilyKey; label: string }[];
  regions: string[];
  categories: string[];
} {
  const familyKeys = FAMILIES.filter((family) =>
    profiles.some((profile) => profile.family === family),
  );
  return {
    families: familyKeys.map((value) => ({ value, label: FAMILY_LABELS[value] })),
    regions: uniqueValues(profiles.map((profile) => profile.region)),
    categories: uniqueValues(profiles.flatMap((profile) => profile.categories)),
  };
}
