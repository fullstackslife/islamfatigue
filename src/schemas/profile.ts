import { z } from 'zod';

// Profile data model for IslamFatigue.xyz.
// Every profile JSON file under src/content/profiles/ must pass this schema.
// Build validation (scripts/validate-content.mjs) fails on any error.

export const PROFILE_KINDS = ['organization', 'individual'] as const;
export type ProfileKind = (typeof PROFILE_KINDS)[number];

export const FAMILIES = [
  'islamic-state',
  'al-qaida',
  'iran-and-proxies',
  'muslim-brotherhood-and-hamas',
  'south-asia',
  'southeast-and-central-asia',
  'other',
] as const;
export type FamilyKey = (typeof FAMILIES)[number];

export const FAMILY_LABELS: Record<FamilyKey, string> = {
  'islamic-state': 'Islamic State',
  'al-qaida': 'Al-Qaida',
  'iran-and-proxies': 'Iran and proxies',
  'muslim-brotherhood-and-hamas': 'Muslim Brotherhood branches and Hamas',
  'south-asia': 'South Asia',
  'southeast-and-central-asia': 'Southeast and Central Asia',
  other: 'Other',
};

export const PROFILE_STATUSES = ['designated', 'delisted', 'active'] as const;
export type ProfileStatus = (typeof PROFILE_STATUSES)[number];

// The four accepted methods to verify a translation (see /standards/).
export const TRANSLATION_METHODS = [
  'official-publisher-translation',
  'named-human-translator',
  'publisher-news-translation',
  'editorial-second-review',
] as const;
export type TranslationMethod = (typeof TRANSLATION_METHODS)[number];

export const EVIDENCE_TYPES = [
  'government-designation',
  'official-record',
  'court-record',
  'news-report',
  'statement',
  'other',
] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export const QUOTE_MAX_LENGTH = 300;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must use the YYYY-MM-DD format')
  .refine(
    (value) => {
      const parsed = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    },
    { message: 'date must be a real calendar date' },
  );

const nonEmpty = z.string().trim().min(1, 'must not be empty');

// Only http:// and https:// links are allowed. z.string().url() alone accepts
// schemes such as javascript: and data:, so the protocol is checked here.
function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const url = z
  .string()
  .url('must be a valid URL')
  .refine(isHttpUrl, { message: 'must use the http:// or https:// scheme' });

const bcp47 = z
  .string()
  .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, 'language must be a BCP47 tag such as en, ar, ur or fa');

export const nameSchema = z
  .object({
    display: nonEmpty,
    original: nonEmpty.optional(),
    language: bcp47.optional(),
    transliteration: nonEmpty.optional(),
  })
  .strict()
  .superRefine((name, ctx) => {
    if ((name.original || name.transliteration) && !name.language) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['language'],
        message: 'name.language is required when original or transliteration is present',
      });
    }
  });

export const designationSchema = z
  .object({
    government: nonEmpty,
    list: nonEmpty,
    date: isoDate,
    sourceUrl: url.optional(),
  })
  .strict();

export const evidenceEntrySchema = z
  .object({
    type: z.enum(EVIDENCE_TYPES),
    date: isoDate,
    publisher: nonEmpty,
    quote: z
      .string()
      .trim()
      .min(1, 'quote must not be empty')
      .max(QUOTE_MAX_LENGTH, `quote must be ${QUOTE_MAX_LENGTH} characters or fewer`),
    sourceUrl: url,
    archivedUrl: url,
    archiveDate: isoDate,
    context: nonEmpty,
    language: bcp47.optional(),
    originalText: nonEmpty.optional(),
    translation: nonEmpty.optional(),
    translationSource: nonEmpty.optional(),
    verificationSource: nonEmpty.optional(),
    verificationMethod: z.enum(TRANSLATION_METHODS).optional(),
  })
  .strict()
  .superRefine((entry, ctx) => {
    const language = (entry.language ?? 'en').toLowerCase();
    const isEnglish = language === 'en' || language.startsWith('en-');
    const hasTranslationFields = Boolean(entry.originalText || entry.translation);
    if (isEnglish && !hasTranslationFields) return;

    if (!entry.originalText) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['originalText'],
        message: 'non-English evidence entry requires originalText',
      });
    }
    if (!entry.translation) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['translation'],
        message: 'non-English evidence entry requires translation',
      });
    }
    if (!entry.verificationSource) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verificationSource'],
        message: 'non-English evidence entry requires verificationSource',
      });
    }
    if (!entry.verificationMethod) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verificationMethod'],
        message: 'non-English evidence entry requires one of the four accepted verificationMethod values',
      });
    }
  });

export const profileSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase kebab-case'),
    kind: z.enum(PROFILE_KINDS),
    name: nameSchema,
    aliases: z.array(nonEmpty).default([]),
    family: z.enum(FAMILIES),
    region: nonEmpty,
    country: nonEmpty.optional(),
    categories: z.array(nonEmpty).min(1, 'at least one category tag is required'),
    summary: nonEmpty,
    designations: z.array(designationSchema),
    evidence: z
      .array(evidenceEntrySchema)
      .min(1, 'at least one evidence log entry is required'),
    status: z.enum(PROFILE_STATUSES),
    lastVerified: isoDate,
  })
  .strict()
  .superRefine((profile, ctx) => {
    if (profile.status === 'designated' && profile.designations.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['designations'],
        message: 'a profile with status "designated" requires at least one designation',
      });
    }
  });

export type ProfileName = z.infer<typeof nameSchema>;
export type Designation = z.infer<typeof designationSchema>;
export type EvidenceEntry = z.infer<typeof evidenceEntrySchema>;
export type Profile = z.infer<typeof profileSchema>;

// Private data must never be stored in a profile file.
// Keys are checked at every level of the JSON before schema parsing.
const PRIVATE_DATA_PATTERNS: RegExp[] = [
  /home[_\s-]?address/i,
  /exact[_\s-]?residence/i,
  /residence/i,
  /^address$/i,
  /street[_\s-]?address/i,
  /phone/i,
  /mobile/i,
  /personal[_\s-]?email/i,
  /^email$/i,
  /e[_\s-]?mail[_\s-]?address/i,
  /family[_\s-]?members?/i,
  /children/i,
  /spouse/i,
  /minors?$/i,
  /date[_\s-]?of[_\s-]?birth/i,
  /^dob$/i,
  /passport/i,
  /social[_\s-]?security/i,
  /private[_\s-]?(citizen|person|individual|people)/i,
];

export function findPrivateDataKeys(value: unknown, path = ''): string[] {
  const hits: string[] = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findPrivateDataKeys(item, `${path}[${index}]`));
    });
    return hits;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const childPath = path ? `${path}.${key}` : key;
      if (PRIVATE_DATA_PATTERNS.some((pattern) => pattern.test(key))) {
        hits.push(childPath);
      }
      hits.push(...findPrivateDataKeys(child, childPath));
    }
  }
  return hits;
}

export interface ProfileValidationResult {
  success: boolean;
  errors: string[];
  profile?: Profile;
}

export function validateProfile(raw: unknown): ProfileValidationResult {
  const errors: string[] = [];

  for (const keyPath of findPrivateDataKeys(raw)) {
    errors.push(`${keyPath}: private data fields are not allowed in a profile`);
  }

  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const location = issue.path.length > 0 ? issue.path.join('.') : '(root)';
      errors.push(`${location}: ${issue.message}`);
    }
    return { success: false, errors };
  }

  if (errors.length > 0) {
    return { success: false, errors };
  }

  return { success: true, errors: [], profile: parsed.data };
}
