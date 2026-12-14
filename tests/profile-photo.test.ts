import assert from "node:assert/strict";
import test from "node:test";
import {
  isProfilePhotoSizeValid,
  PROFILE_PHOTO_MAX_BYTES,
  PROFILE_PHOTO_MIN_BYTES,
} from "../src/lib/profile-photo";

test("profile photos accept the inclusive 50 KB to 10 MB range", () => {
  assert.equal(isProfilePhotoSizeValid(PROFILE_PHOTO_MIN_BYTES), true);
  assert.equal(isProfilePhotoSizeValid(PROFILE_PHOTO_MAX_BYTES), true);
  assert.equal(isProfilePhotoSizeValid(PROFILE_PHOTO_MIN_BYTES - 1), false);
  assert.equal(isProfilePhotoSizeValid(PROFILE_PHOTO_MAX_BYTES + 1), false);
});
