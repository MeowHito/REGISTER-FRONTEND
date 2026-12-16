/**
 * Answer types of an extra-question option that carry a runner's photo
 * ("fixed text + attach photo"). FIXED_IMAGE requires the photo, FIXED_IMAGE_OPTIONAL doesn't.
 */
export const PHOTO_REQUIRED = "FIXED_IMAGE";
export const PHOTO_OPTIONAL = "FIXED_IMAGE_OPTIONAL";

export const isPhotoOption = (o) => o?.inputType === PHOTO_REQUIRED || o?.inputType === PHOTO_OPTIONAL;
