/**
 * A runner (guest) whose basic details are missing: name, gender, birth date or ID number.
 * Accounts imported from the old registration system carry only a name, so they all start here.
 */
export const needsProfileUpdate = (me) =>
  me?.role?.roleType === "guest" &&
  [me.firstName, me.lastName, me.gender, me.birthDate, me.idNo].some((v) => v === null || v === undefined || v === "");
