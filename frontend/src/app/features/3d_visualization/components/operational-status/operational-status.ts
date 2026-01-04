import { firstValueFrom } from 'rxjs';
import { OperationalStatusService } from '../../services/operational-status.service';
import { TranslationService } from '../../../../services/translation/translation.service';

/**
 * Normalize an object returned by the controller into a cache of lower-cased id sets
 */
function buildCacheFromIdsObj(idsObj: any): { [section: string]: Set<string> } {
  const cache: { [section: string]: Set<string> } = {};
  if (!idsObj || typeof idsObj !== 'object') return cache;
  Object.keys(idsObj).forEach(k => {
    try {
      const arr = idsObj[k];
      if (Array.isArray(arr)) {
        cache[k.toLowerCase()] = new Set(arr.map((x: any) => String(x).toLowerCase()));
      }
    } catch {
      // ignore malformed sections
    }
  });
  return cache;
}

/**
 * Fetch the OperationalStatus ids object and convert to a normalized cache of sets.
 * Returns null on failure or if file is falsy.
 */
export async function fetchAllowedIdsCache(operationalStatusService: OperationalStatusService, file: string | null): Promise<{ [section: string]: Set<string> } | null> {
  if (!file) return null;
  try {
    const idsObj: any = await firstValueFrom(operationalStatusService.GetOperationalStatusIds(file));
    return buildCacheFromIdsObj(idsObj);
  } catch (e) {
    // propagate null on failure to keep behaviour consistent with previous code
    return null;
  }
}

/**
 * Decide whether an entity should be included based on the provided cache.
 * Solar parks and car parks are always included.
 */
export function shouldIncludeEntity(allowedIdsCache: { [section: string]: Set<string> } | null, kind: string, id?: string | null): boolean {
  try {
    if (!id) return false;
    const mapKey = (kind || '').toLowerCase();
    if (mapKey === 'solarparks' || mapKey === 'carparks') return true;
    if (!allowedIdsCache) return true;
    const set = allowedIdsCache[mapKey];
    if (!set) return false;
    return set.has(String(id).toLowerCase());
  } catch {
    return false;
  }
}

// Normalize response into a flat combined data object (merge general + restricted variants and handle legacy/new shapes)
function normalizeResponse(res: any): any {
  if (!res) return {};
  try {
    // new style: OPERATIONAL_STATUS wrapper
    if (res.OPERATIONAL_STATUS) {
      const gen = res.OPERATIONAL_STATUS.GENERAL_DATA || {};
      const rest = res.OPERATIONAL_STATUS.RESTRICTED_DATA || {};
      return Object.assign({}, gen, rest);
    }

    // common variants: GENERAL_DATA / generalData and RESTRICTED_DATA / restrictedData
    const general = res.GENERAL_DATA || res.generalData || {};
    const restricted = res.RESTRICTED_DATA || res.restrictedData || {};
    const merged = Object.assign({}, general, restricted);
    if (Object.keys(merged).length > 0) return merged;

    // fallback to object root
    if (res && typeof res === 'object') return res;
    return {};
  } catch {
    return (res && typeof res === 'object') ? res : {};
  }
}

// Translate primitive value (attempt translation for known tokens)
function translatePrimitive(t: TranslationService | null, v: string | number | boolean): string {
  const s = String(v);
  if (t && typeof t.translate === 'function') {
    const translated = t.translate(s);
    return (translated && translated !== s) ? translated : s;
  }
  return s;
}

// Format an object with translated keys and values; keys are wrapped in <strong> tags
function formatObject(t: TranslationService | null, obj: any): string {
  try {
    const parts: string[] = [];
    Object.keys(obj).forEach(kk => {
      try {
        const raw = obj[kk];
        const keyLabel = (t && typeof t.translate === 'function') ? (t.translate(kk) || kk) : kk;
        let valStr: string;
        if (raw === null || raw === undefined) valStr = '';
        else if (typeof raw === 'object') valStr = JSON.stringify(raw);
        else valStr = translatePrimitive(t, raw as any);
        parts.push(`<strong>${keyLabel}</strong>: ${valStr}`);
      } catch {
        // ignore malformed property
      }
    });
    return parts.join('<br>');
  } catch {
    try { return JSON.stringify(obj); } catch { return String(obj); }
  }
}

// Format an array: primitives -> translated join, objects -> per-object formatting
function formatArray(t: TranslationService | null, arr: any[]): string {
  if (!Array.isArray(arr)) return '';
  // primitives
  if (arr.every(el => (typeof el === 'string' || typeof el === 'number' || typeof el === 'boolean'))) {
    return arr.map(el => translatePrimitive(t, el as any)).join(', ');
  }
  // array of objects -> format each object and separate with a visual separator and blank line
  const blocks = arr.map(el => {
    if (!el || typeof el !== 'object') return String(el);
    return formatObject(t, el);
  });
  // join with blank line + separator + blank line between objects
  return blocks.join('<br><br>---<br><br>');
}

// Generic formatter that delegates to helpers and handles distances special-case
function formatValueWithTranslation(t: TranslationService | null, keyName: string, v: any): string {
  try {
    if (v === null || v === undefined) return '';
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return translatePrimitive(t, v as any);
    if (Array.isArray(v)) return formatArray(t, v);
    if (typeof v === 'object') {
      // distances special-case
      const keyNormalized = String(keyName || '').toLowerCase();
      if (/(distanc).*dock/.test(keyNormalized) || /distances_to_docks/.test(keyNormalized) || /distancestodocks/.test(keyNormalized)) {
        const parts: string[] = [];
        Object.keys(v).forEach(dk => {
          try {
            const raw = v[dk];
            const num = (typeof raw === 'number') ? raw : Number(raw);
            if (!isNaN(num)) parts.push(`${dk}: ${num} m`);
            else parts.push(`${dk}: ${translatePrimitive(t, raw as any)}`);
          } catch { parts.push(`${dk}: ${String(v[dk])}`); }
        });
        return parts.join('<br>');
      }

      // generic object
      return formatObject(t, v);
    }
    return String(v);
  } catch {
    try { return JSON.stringify(v); } catch { return String(v); }
  }
}

export async function fetchInfoEntries(operationalStatusService: OperationalStatusService, t: TranslationService, file: string | null, id: string, privileged: boolean): Promise<{ title: string; entries: { keyLabel: string; valueLabel: string }[] }> {
  const fallback = { title: String(id || 'Info'), entries: [] as { keyLabel: string; valueLabel: string }[] };
  if (!file) return fallback;
  try {
    const call$ = privileged
      ? operationalStatusService.GetOperationalStatusFull(file, String(id))
      : operationalStatusService.GetOperationalStatusOnlyGeneralData(file, String(id));
    const res: any = await firstValueFrom(call$);

    // If still empty, try some fallbacks
    let dataToUse = normalizeResponse(res);
    if (!dataToUse || Object.keys(dataToUse).length === 0) {
      if (res && res.generalData && Object.keys(res.generalData || {}).length > 0) dataToUse = res.generalData;
      else if (res && typeof res === 'object' && Object.keys(res).length > 0) dataToUse = res;
      else dataToUse = {};
    }

    const entries: { keyLabel: string; valueLabel: string }[] = [];
    Object.keys(dataToUse || {}).forEach(rawKey => {
      try {
        const rawVal = dataToUse[rawKey];
        const keyLabel = (t && typeof t.translate === 'function') ? (t.translate(rawKey) || rawKey) : rawKey;
        const valueLabel = formatValueWithTranslation(t, rawKey, rawVal);
        entries.push({ keyLabel, valueLabel });
      } catch {
        // skip malformed
      }
    });

    return { title: String(id || 'Info'), entries };
  } catch (e) {
    return fallback;
  }
}
