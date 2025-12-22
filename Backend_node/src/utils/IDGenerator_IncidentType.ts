/**
 * Utilities to generate and parse IncidentType IDs in the format: T-INC001
 * - Prefix is fixed to `T-INC`
 * - Sequence is 3 digits, zero-padded (001..999)
 */

/**
 * Returns a RegExp that matches IncidentType IDs (captures the numeric sequence).
 */
export function createIdPattern(): RegExp {
  return /^T-INC(\d{3})$/;
}

/**
 * Returns a MongoDB-compatible regex string to find IncidentType IDs.
 */
export function createIdRegexString(): string {
  return `^T-INC\\d{3}$`;
}

/**
 * Returns the first IncidentType ID: T-INC001
 */
export function generateFirstId(): string {
  return `T-INC001`;
}

/**
 * Generates next IncidentType ID given the current max sequence number.
 * @param maxSequence - current maximum numeric sequence (0 if none)
 * @returns next ID (e.g. if maxSequence=1 => T-INC002)
 */
export function generateNextId(maxSequence: number): string {
  const next = (maxSequence ?? 0) + 1;
  if (next > 999) {
    throw new Error('IncidentType sequence overflow: exceeds 999');
  }
  const padded = String(next).padStart(3, '0');
  return `T-INC${padded}`;
}

/**
 * Extracts the numeric sequence from an IncidentType ID.
 * Returns null if the id does not match.
 */
export function extractSequenceNumber(id: string): number | null {
  const match = id.match(createIdPattern());
  if (match && match[1]) {
    return parseInt(match[1], 10);
  }
  return null;
}
