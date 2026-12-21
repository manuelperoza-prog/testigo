import * as ImageManipulator from 'expo-image-manipulator';

export const MAX_PROOF_AGE_MINUTES = 10;
export const MAX_IMAGE_WIDTH = 1080;
export const WEBP_QUALITY = 0.75;

/**
 * Parses an EXIF DateTime string ('YYYY:MM:DD HH:MM:SS') into a timestamp in ms.
 */
export function parseExifTimestamp(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Handle seconds vs milliseconds
    return raw < 1e12 ? raw * 1000 : raw;
  }
  if (typeof raw !== 'string' || !raw.trim()) return null;

  const exifMatch = raw.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (exifMatch) {
    const [, y, m, d, hh, mm, ss] = exifMatch;
    const dt = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss)
    );
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }

  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : parsed;
}

export interface TimestampValidationResult {
  valid: boolean;
  capturedAtIso: string | null;
  ageMinutes: number | null;
  reason?: string;
}

/**
 * Validates that a screenshot/recent photo was captured within MAX_PROOF_AGE_MINUTES (<= 10 min).
 */
export function validateRecentCaptureTimestamp(
  candidateMs: number | null,
  nowMs: number = Date.now()
): TimestampValidationResult {
  if (!candidateMs || !Number.isFinite(candidateMs)) {
    return {
      valid: false,
      capturedAtIso: null,
      ageMinutes: null,
      reason:
        'La imagen no tiene fecha de creación verificable. Usa la cámara en vivo o una captura reciente (≤ 10 min).',
    };
  }

  const diffMs = nowMs - candidateMs;
  if (diffMs < -2 * 60 * 1000) {
    return {
      valid: false,
      capturedAtIso: null,
      ageMinutes: null,
      reason: 'La fecha de la imagen está en el futuro y fue rechazada.',
    };
  }

  const ageMinutes = Math.max(0, Math.floor(diffMs / 60000));
  if (ageMinutes > MAX_PROOF_AGE_MINUTES) {
    return {
      valid: false,
      capturedAtIso: new Date(candidateMs).toISOString(),
      ageMinutes,
      reason: `Imagen rechazada: fue tomada hace ${ageMinutes} min (máximo permitido: ${MAX_PROOF_AGE_MINUTES} min).`,
    };
  }

  return {
    valid: true,
    capturedAtIso: new Date(candidateMs).toISOString(),
    ageMinutes,
  };
}

/**
 * Compresses any captured/picked image to WebP (max 1080px wide, quality 0.75).
 */
export async function compressProofToWebP(
  uri: string,
  originalWidth?: number
): Promise<{ uri: string; width: number; height: number; base64?: string }> {
  const actions: ImageManipulator.Action[] =
    originalWidth && originalWidth > MAX_IMAGE_WIDTH
      ? [{ resize: { width: MAX_IMAGE_WIDTH } }]
      : !originalWidth
      ? [{ resize: { width: MAX_IMAGE_WIDTH } }]
      : [];

  const result = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: WEBP_QUALITY,
    format: ImageManipulator.SaveFormat.WEBP,
    base64: true,
  });

  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
    base64: result.base64,
  };
}
