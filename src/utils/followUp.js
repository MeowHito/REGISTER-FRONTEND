/**
 * Follow-up of an extra-question answer: what the runner is asked next when they pick it
 * ("เคยมางานนี้ไหม → เคย → แนบหลักฐาน"). Set per option in the back office (option.followUp):
 *   { type: FILE | TEXT | CHOICE, required, label, labelEn, maxFiles, accept: IMAGE | IMAGE_PDF, choices }
 * The runner's reply is stored on the picked option value: attachmentUrls (FILE) or followUpValue.
 */
export const FOLLOW_UP_TYPES = ["FILE", "TEXT", "CHOICE"];
export const MAX_FOLLOW_UP_FILES = 10;

/** The option's follow-up, or null when picking it asks nothing more ("other, specify" never has one). */
export const followUpOf = (option) =>
  option && option.inputType !== "FREE_TEXT" && FOLLOW_UP_TYPES.includes(option.followUp?.type)
    ? option.followUp
    : null;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const acceptedTypes = (fu) => (fu?.accept === "IMAGE_PDF" ? [...IMAGE_TYPES, "application/pdf"] : IMAGE_TYPES);
export const acceptedLabel = (fu) => (fu?.accept === "IMAGE_PDF" ? "JPG, PNG, PDF" : "JPG, PNG");

/** By MIME type, or by extension when the browser gives none. */
export const isAcceptedFile = (file, fu) => {
  if (file?.type) return acceptedTypes(fu).includes(file.type);
  const ext = String(file?.name || "").split(".").pop().toLowerCase();
  return ["jpg", "jpeg", "png", "webp", ...(fu?.accept === "IMAGE_PDF" ? ["pdf"] : [])].includes(ext);
};

export const isPdfUrl = (url) => /\.pdf($|\?)/i.test(String(url || ""));
