import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const GITHUB_REPO_OWNER = 'manuelperoza-prog';
export const GITHUB_REPO_NAME = 'testigo';
export const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`;
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`;

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string | null;
  hasUpdate: boolean;
  releaseUrl: string;
  apkDownloadUrl: string | null;
  releaseNotes: string;
  status: 'update_available' | 'up_to_date' | 'unavailable';
  message?: string;
}

export function getCurrentAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.1.0';
}

function parseSemver(raw: string): [number, number, number] {
  const clean = raw.trim().replace(/^v/i, '').split('-')[0];
  const parts = clean.split('.').map((n) => parseInt(n, 10) || 0);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const currentVersion = getCurrentAppVersion();

  try {
    const res = await fetch(GITHUB_RELEASES_API, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });

    if (!res.ok) {
      return {
        currentVersion,
        latestVersion: null,
        hasUpdate: false,
        releaseUrl: GITHUB_RELEASES_URL,
        apkDownloadUrl: null,
        releaseNotes: '',
        status: 'unavailable',
        message:
          res.status === 404
            ? 'Aún no hay un release público disponible en GitHub.'
            : `No se pudo comprobar actualizaciones (HTTP ${res.status}).`,
      };
    }

    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      body?: string;
      assets?: { name?: string; browser_download_url?: string }[];
    };

    const latestTag = data.tag_name ?? currentVersion;
    const latestVersion = latestTag.replace(/^v/i, '');
    const hasUpdate = compareSemver(latestVersion, currentVersion) > 0;
    const apkAsset = (data.assets ?? []).find((a) =>
      (a.name ?? '').toLowerCase().endsWith('.apk')
    );

    return {
      currentVersion,
      latestVersion,
      hasUpdate,
      releaseUrl: data.html_url ?? GITHUB_RELEASES_URL,
      apkDownloadUrl:
        Platform.OS === 'android'
          ? (apkAsset?.browser_download_url ?? data.html_url ?? null)
          : (data.html_url ?? null),
      releaseNotes:
        (data.body ?? '').trim() ||
        'Mejoras de estabilidad, diseño y correcciones.',
      status: hasUpdate ? 'update_available' : 'up_to_date',
      message: hasUpdate
        ? `Nueva versión v${latestVersion} disponible.`
        : `Ya tienes la última versión (v${currentVersion}).`,
    };
  } catch {
    return {
      currentVersion,
      latestVersion: null,
      hasUpdate: false,
      releaseUrl: GITHUB_RELEASES_URL,
      apkDownloadUrl: null,
      releaseNotes: '',
      status: 'unavailable',
      message: 'Sin conexión para verificar actualizaciones en GitHub.',
    };
  }
}
