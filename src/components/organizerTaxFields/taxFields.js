// Field names and helpers for OrganizerTaxFields, kept out of the component file for fast refresh.
export const TAX_FIELDS = ["taxpayerType", "taxId", "branchCode", "bankName", "bankAccountName", "bankAccountNo"];
export const BANK_FIELDS = ["bankName", "bankAccountName", "bankAccountNo"];
export const HEAD_OFFICE = "00000";

/** The tax fields for a save request. A cleared field is sent as "" so the backend clears it too
 *  (it leaves a field it is not sent alone). */
export const taxPayload = (values) =>
  Object.fromEntries(TAX_FIELDS.map((k) => [k, values?.[k] ?? ""]));

export const hasTaxValues = (values) => TAX_FIELDS.some((k) => !!values?.[k]);
