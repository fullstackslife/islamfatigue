import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  INCIDENT_TYPE_LABELS,
  incidentSchema,
  type Incident,
  type IncidentType,
} from '../schemas/incident';

const INCIDENTS_DIR = join(process.cwd(), 'src/content/incidents');

// Cache only in production builds. In dev, re-read the incident files on every call.
const isDev = Boolean(import.meta.env?.DEV);

let cache: Incident[] | null = null;
let slugFiles: string[] | null = null;

function loadIncidents(): Incident[] {
  if (!isDev && cache) return cache;

  if (isDev || !slugFiles) {
    slugFiles = readdirSync(INCIDENTS_DIR)
      .filter((name) => name.endsWith('.json'))
      .sort();
  }

  const incidents = slugFiles.map((file) => {
    const raw = JSON.parse(readFileSync(join(INCIDENTS_DIR, file), 'utf8'));
    const result = incidentSchema.safeParse(raw);
    if (!result.success) {
      const details = result.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid incident file ${file}: ${details}`);
    }
    return result.data;
  });

  incidents.sort((a, b) => a.number - b.number);
  if (!isDev) cache = incidents;
  return incidents;
}

export function getAllIncidents(): Incident[] {
  return loadIncidents();
}

export function incidentHref(incident: Incident): string {
  return `/child-indoctrination/${incident.slug}/`;
}

export function incidentTypeLabel(type: IncidentType): string {
  return INCIDENT_TYPE_LABELS[type];
}

export function incidentCounts(incidents: Incident[]): {
  total: number;
  incidents: number;
  programs: number;
  contested: number;
  anchors: number;
  withCategoryNote: number;
} {
  return {
    total: incidents.length,
    incidents: incidents.filter((item) => item.entryType === 'INCIDENT').length,
    programs: incidents.filter((item) => item.entryType === 'PROGRAM').length,
    contested: incidents.filter((item) => item.entryType === 'CONTESTED').length,
    anchors: incidents.filter((item) => item.entryType === 'ANCHOR').length,
    withCategoryNote: incidents.filter((item) => Boolean(item.categoryNote)).length,
  };
}
