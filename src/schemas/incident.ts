import { z } from 'zod';

// Data model for the Child Indoctrination section.
// Every incident JSON file under src/content/incidents/ must pass this schema.
// Build validation (scripts/validate-content.mjs) fails on any error.

export const INCIDENT_TYPES = ['INCIDENT', 'PROGRAM', 'CONTESTED', 'ANCHOR'] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  INCIDENT: 'Incident',
  PROGRAM: 'Program',
  CONTESTED: 'Contested translation',
  ANCHOR: 'Anchor case, cross-reference',
};

export const SOURCE_STATUSES = [
  'primary verified',
  'reporting verified',
  'secondary, primary not yet verified',
  'cross-reference, local file',
] as const;
export type SourceStatus = (typeof SOURCE_STATUSES)[number];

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

export const sourceSchema = z
  .object({
    name: nonEmpty,
    url: url.optional(),
    archivedUrl: url.optional(),
    archiveDate: isoDate.optional(),
    verification: z.enum(SOURCE_STATUSES),
    note: nonEmpty.optional(),
  })
  .strict()
  .superRefine((source, ctx) => {
    if (source.verification === 'cross-reference, local file') return;
    if (!source.url) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['url'],
        message: 'source.url is required for every source that is not a local cross-reference',
      });
    }
    if (!source.archivedUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['archivedUrl'],
        message: 'source.archivedUrl (Wayback link) is required for every source',
      });
    }
    if (!source.archiveDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['archiveDate'],
        message: 'source.archiveDate is required for every source',
      });
    }
  });

export const mediaSchema = z
  .object({
    kind: z.enum(['photograph', 'chart', 'illustration']),
    src: z
      .string()
      .regex(/^\/images\/[a-z0-9/_-]+\.(jpe?g|png|webp|svg)$/i, 'media.src must be a local image path'),
    alt: nonEmpty,
    caption: nonEmpty,
    credit: nonEmpty,
    license: nonEmpty,
  })
  .strict();

export const incidentSchema = z
  .object({
    number: z.number().int().min(1),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase kebab-case'),
    title: nonEmpty,
    entryType: z.enum(INCIDENT_TYPES),
    dateText: nonEmpty,
    place: nonEmpty,
    country: nonEmpty,
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}(,[A-Z]{2})*$/, 'countryCode must be one or more ISO 3166-1 alpha-2 codes'),
    description: nonEmpty,
    categoryNote: nonEmpty.optional(),
    crossReference: nonEmpty.optional(),
    sources: z.array(sourceSchema).min(1, 'at least one source is required'),
    media: mediaSchema.optional(),
    lastVerified: isoDate,
  })
  .strict()
  .superRefine((incident, ctx) => {
    if (incident.entryType === 'ANCHOR' && !incident.crossReference) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['crossReference'],
        message: 'an ANCHOR entry requires crossReference',
      });
    }
    if (incident.entryType !== 'ANCHOR' && incident.crossReference) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['crossReference'],
        message: 'crossReference is only allowed on an ANCHOR entry',
      });
    }
    if (incident.entryType === 'CONTESTED' && !/contested/i.test(incident.description)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['description'],
        message: 'a CONTESTED entry must state that the translation is contested',
      });
    }
  });

export type IncidentSource = z.infer<typeof sourceSchema>;
export type IncidentMedia = z.infer<typeof mediaSchema>;
export type Incident = z.infer<typeof incidentSchema>;

export interface IncidentValidationResult {
  success: boolean;
  errors: string[];
  incident?: Incident;
}

export function validateIncident(raw: unknown): IncidentValidationResult {
  const parsed = incidentSchema.safeParse(raw);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => {
      const location = issue.path.length > 0 ? issue.path.join('.') : '(root)';
      return `${location}: ${issue.message}`;
    });
    return { success: false, errors };
  }
  return { success: true, errors: [], incident: parsed.data };
}
