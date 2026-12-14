export const PROFILE_PHOTO_MIN_BYTES = 50 * 1024;
export const PROFILE_PHOTO_MAX_BYTES = 10 * 1024 * 1024;

export function isProfilePhotoSizeValid(size: number) {
  return (
    Number.isInteger(size) &&
    size >= PROFILE_PHOTO_MIN_BYTES &&
    size <= PROFILE_PHOTO_MAX_BYTES
  );
}
