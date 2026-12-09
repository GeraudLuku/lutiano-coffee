import i18n from '../i18n';
import { toast } from '../components/ui';
import { errorMessage } from './errors';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Uploads a picked image after its owner was saved. A failed upload only warns: the saved record is kept. `what` is the translated name of the owner. */
export async function uploadPicked(file: File | null, upload: (file: File) => Promise<unknown>, what: string) {
  if (!file) return;
  try { await upload(file); }
  catch (x) { toast(i18n.t('ui.imageUploadFailed', { what, error: errorMessage(x) }), 'error'); }
}

/**
 * The URL to show in an image, or undefined. Only object URLs, relative paths, data image URIs and http(s) URLs
 * are accepted, so a value from a file input or the API can never be used as a non-image source.
 */
export function safeImageSrc(url: string | null | undefined): string | undefined {
  if (!url || !/^(blob:|data:image\/|\/(?!\/)|https?:\/\/)/i.test(url)) return undefined;
  try {
    // Serialise the URL rather than passing the raw input through to the DOM.
    return new URL(url, window.location.href).href;
  } catch {
    return undefined;
  }
}
