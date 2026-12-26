/**
 * Free-plan photo storage (`src/services/photoEncoder.ts`)
 *
 * Firebase Storage requires the paid Blaze plan. In `firestore` mode, photos are
 * resized and saved as a JPEG data URI directly inside the Firestore document.
 */

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AppSecurityError } from '../utils/errors';

const DATA_URI_PREFIX = 'data:image/jpeg;base64,';

/**
 * Same limit as `isValidPhoto()` in firestore.rules. A completed report holds up to
 * three copies (before, after, resolution.afterImageUrl) and must stay under 1 MiB.
 */
export const MAX_PHOTO_CHARS = 300_000;

const REPORT_STEPS = [
  { width: 1000, compress: 0.6 },
  { width: 800, compress: 0.5 },
  { width: 600, compress: 0.4 },
  { width: 400, compress: 0.3 },
];
const AVATAR_STEPS = [{ width: 256, compress: 0.6 }];

export const isInlinePhoto = (uri?: string | null): boolean =>
  Boolean(uri && uri.startsWith('data:'));

/** Resizes a local photo, lowering its quality until it fits in the document. */
export async function encodePhotoForFirestore(
  uri: string,
  kind: 'report' | 'avatar'
): Promise<string> {
  for (const step of kind === 'avatar' ? AVATAR_STEPS : REPORT_STEPS) {
    const rendered = await ImageManipulator.manipulate(uri)
      .resize({ width: step.width })
      .renderAsync();
    const { base64 } = await rendered.saveAsync({
      base64: true,
      compress: step.compress,
      format: SaveFormat.JPEG,
    });
    if (base64 && DATA_URI_PREFIX.length + base64.length <= MAX_PHOTO_CHARS) {
      return DATA_URI_PREFIX + base64;
    }
  }
  throw new AppSecurityError(
    'invalid-argument',
    'This photo is too large. Please choose another one.'
  );
}
