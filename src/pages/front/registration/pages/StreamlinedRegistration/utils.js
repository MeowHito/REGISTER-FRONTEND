import dayjs from "dayjs";
import { followUpOf } from "utils/followUp";

/**
 * Race age under the event's `ageCalcMethod`, the same rule the backend stores on the order
 * (AgeGroupUtils.raceAge):
 *  - BIRTH_YEAR: race year − birth year
 *  - EXACT_DATE: completed years on race day
 *  - unset (events from before the option): this year − birth year
 * Race day is the distance's own date, else the event's.
 */
export const raceAge = (birthDate, event, eventType) => {
  if (!birthDate) return null;
  const birth = dayjs(birthDate);
  if (!birth.isValid()) return null;
  const method = event?.ageCalcMethod;
  if (method !== "BIRTH_YEAR" && method !== "EXACT_DATE") return dayjs().year() - birth.year();
  const raceDay = dayjs(eventType?.eventDate || event?.eventDate || undefined);
  if (method === "EXACT_DATE") return Math.max(0, raceDay.startOf("day").diff(birth.startOf("day"), "year"));
  return raceDay.year() - birth.year();
};

/** The distance's age group a runner falls in, or null. Same rule the order is priced/labelled with. */
export const findAgeGroup = (eventType, birthDate, gender, event) => {
  const age = raceAge(birthDate, event, eventType);
  if (age == null) return null;
  return (eventType?.ageGroups || []).find(
    (group) =>
      group.gender === gender &&
      ((age >= group.minAge && age <= group.maxAge) ||
        (age >= group.minAge && group.maxAge === null) ||
        (age <= group.maxAge && group.minAge === null))
  ) || null;
};

/**
 * Re-shape the raw form `applicants` array into the exact `order.applicants`
 * structure expected by RegistrationDetail / createOrder. Logic mirrors
 * RegistrationInfo.onFinish so the downstream flow is fully reused.
 */
export const finalizeApplicants = (rawApplicants, event, t) => {
  const applicants = rawApplicants || [];
  const globalFields = event?.selectionFields || [];
  const allEventTypes = event?.eventTypes || [];

  return applicants.map((applicantInput) => {
    const applicant = { ...applicantInput };
    const eventTypeId = applicant.eventTypeId;
    const selectedEventType = allEventTypes.find((et) => et.id === eventTypeId);
    const eventTypeFields = selectedEventType?.selectionFields || [];
    const allFields = [...globalFields, ...eventTypeFields];

    // ---- age group label ----
    const matchedGroup = findAgeGroup(selectedEventType, applicant.birthDate, applicant.gender, event);
    const { minAge, maxAge } = matchedGroup || {};

    if (minAge != null && maxAge != null) {
      applicant.ageGroupName = `${t("front.eventDetail.age")} ${minAge} - ${maxAge} ${t("front.eventDetail.year")}`;
    } else if (minAge != null) {
      applicant.ageGroupName = `${t("front.eventDetail.age")} ${minAge} ${t("front.eventDetail.orMore")}`;
    } else if (maxAge != null) {
      applicant.ageGroupName = `${t("front.eventDetail.age")}${t("front.eventDetail.notOver")} ${maxAge} ${t("front.eventDetail.year")}`;
    } else {
      applicant.ageGroupName = t("back.reg.form.noCompetitiveAgeGroup");
    }

    // ---- structure selection answers ----
    const answers = applicant.selectionAnswers || {};
    const structuredAnswers = Object.entries(answers)
      .map(([questionKey, answerRaw]) => {
        const field = allFields.find(
          (f) => f.id === questionKey || f.title === questionKey
        );
        if (!field) return null;

        const question = {
          id: field.id,
          value: field.title,
          valueEn: field.titleEn,
        };

        // Free-text, 1-5 rating and picture answers carry no option: store the raw value.
        if (field.type === "TEXT" || field.type === "RATING") {
          if (answerRaw === undefined || answerRaw === null || answerRaw === "") return null;
          return { question, value: answerRaw };
        }
        if (field.type === "IMAGE") {
          // uploaded before finalize (see StreamlinedRegistration.checkout): { value: url }
          if (!answerRaw || typeof answerRaw !== "object" || Array.isArray(answerRaw) || !answerRaw.value) return null;
          return { question, value: { value: answerRaw.value, inputType: "IMAGE" } };
        }

        const formatOption = (optId) => {
          const opt = field.options.find((o) => o.id === optId);
          return opt
            ? {
                id: opt.id,
                value: opt.value,
                valueEn: opt.valueEn,
                inputType: opt.inputType,
              }
            : null;
        };

        if (typeof answerRaw === "object" && answerRaw?.selected !== undefined) {
          const selectedRaw = answerRaw.selected;
          const freeTextValues = answerRaw.freeTextValues || {};
          const replies = answerRaw.followUps || {};
          // The picked answer's follow-up reply: file URLs (uploaded at checkout) or the typed/picked text.
          const withFollowUp = (opt) => {
            const fu = followUpOf(field.options.find((o) => o.id === opt?.id));
            const reply = opt && replies[opt.id];
            if (!fu || !reply) return opt;
            if (fu.type === "FILE") {
              const urls = Array.isArray(reply) ? reply.filter((u) => typeof u === "string" && u) : [];
              return urls.length ? { ...opt, attachmentUrls: urls } : opt;
            }
            return typeof reply === "string" ? { ...opt, followUpValue: reply } : opt;
          };

          if (Array.isArray(selectedRaw)) {
            const value = selectedRaw
              .map((optId) => {
                const opt = formatOption(optId);
                if (!opt) return null;
                if (opt.inputType === "FREE_TEXT" && freeTextValues[optId]) {
                  return { ...opt, freeTextValue: freeTextValues[optId] };
                }
                return withFollowUp(opt);
              })
              .filter(Boolean);
            return { question, value };
          }

          const selectedOpt = formatOption(selectedRaw);
          if (selectedOpt?.inputType === "FREE_TEXT" && answerRaw.freeText) {
            return {
              question,
              value: { ...selectedOpt, freeTextValue: answerRaw.freeText },
            };
          }
          return { question, value: withFollowUp(selectedOpt) };
        }

        let value;
        if (Array.isArray(answerRaw)) {
          value = answerRaw
            .map((a) => (typeof a === "object" && a.id ? a : formatOption(a)))
            .filter(Boolean);
        } else {
          value =
            typeof answerRaw === "object" && answerRaw.id
              ? answerRaw
              : formatOption(answerRaw);
        }

        return { question, value };
      })
      .filter(Boolean);

    applicant.selectionAnswers = structuredAnswers;
    return applicant;
  });
};

/**
 * Extra (finisher / special) shirts of an applicant as the backend's list shape; the race
 * shirt stays on shirtTypeId / shirtSizeId.
 */
export const extraShirtList = (applicant) =>
  Object.values(applicant?.extraShirts || {})
    .filter((s) => s && s.shirtTypeId)
    .map((s) => ({
      category: s.category,
      shirtTypeId: s.shirtTypeId,
      shirtTypeName: s.shirtTypeName,
      shirtSizeId: s.shirtSizeId,
      shirtSizeName: s.shirtSizeName,
    }));

/** Price of one ticket of a distance: per person, or per team for a whole-team price. */
export const ticketPrice = (eventType, unitPrice) => {
  if (!eventType?.isTeam) return Number(unitPrice) || 0;
  const size = Number(eventType.teamSize) || 1;
  return eventType.teamPricing === "PER_TEAM" ? Number(unitPrice) || 0 : (Number(unitPrice) || 0) * size;
};

/** Sum of all ticket quantities. */
export const totalQty = (tickets) =>
  Object.values(tickets || {}).reduce((sum, q) => sum + (Number(q) || 0), 0);

/**
 * A distance is never closed just because its price phases (Early Bird…) have ended: once the
 * last phase is over it sells at the standard price until the event's registration window
 * closes, which the page handles as a whole. Kept as a function so callers stay unchanged.
 */
export const isEventTypeClosed = () => false;

/** Resolve the current price for an event type, preferring live availability. */
export const resolvePricing = (eventType, availability) => {
  const closed = isEventTypeClosed(eventType);
  const info = (availability || []).find(
    (a) => a.eventTypeId === eventType.id
  );
  if (info && info.currentPrice != null) {
    return {
      price: info.currentPrice,
      paymentName: info.paymentName ?? null,
      pricingId: info.isSpecialPrice ? info.pricingId ?? null : null,
      isSpecialPrice: !!info.isSpecialPrice,
      isAvailable: !closed && (info.isAvailable ?? true),
      availableQuota: info.availableQuota ?? null,
      isClosed: closed,
    };
  }
  return {
    price: eventType.price ?? 0,
    paymentName: null,
    pricingId: null,
    isSpecialPrice: false,
    isAvailable: !closed && !eventType.isQuotaFull,
    availableQuota: null,
    isClosed: closed,
  };
};

/**
 * Count how many units of an add-on the current selection buys: the quantity
 * for a per-order add-on, or the number of runners ticked for a per-applicant one.
 */
export const addOnPickedCount = (addOn, selection) => {
  if (!selection) return 0;
  if (addOn?.perApplicant) {
    return Object.values(selection.applicants || {}).filter(Boolean).length;
  }
  return Number(selection.qty) || 0;
};

/**
 * Add-ons to show a buyer, in the organizer's order. Sold-out ones stay on the
 * list (greyed out by the picker) — hiding them just makes people wonder where
 * the hotel they were told about went.
 */
export const sellableAddOns = (event) =>
  (event?.addOns || [])
    .filter((a) => a.active !== false)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

/**
 * Flatten the picker's selection state into order lines. A per-applicant add-on
 * produces one line per ticked runner (carrying that runner's index, which is
 * how the backend attaches it to the right orderDetail); a per-order add-on
 * produces a single line with a quantity.
 */
export const buildAddOnOrder = (addOns, selections) => {
  const lines = [];

  (addOns || []).forEach((addOn) => {
    const selection = (selections || {})[addOn.id];
    const count = addOnPickedCount(addOn, selection);
    if (count < 1) return;

    const unitPrice = Number(addOn.price) || 0;
    const note = selection?.note?.trim() || undefined;
    const base = {
      addOnId: addOn.id,
      name: addOn.name,
      nameEn: addOn.nameEn,
      unitPrice,
      note,
      perApplicant: !!addOn.perApplicant,
    };

    if (addOn.perApplicant) {
      Object.entries(selection.applicants || {})
        .filter(([, on]) => on)
        .map(([index]) => Number(index))
        .sort((a, b) => a - b)
        .forEach((applicantIndex) => {
          lines.push({ ...base, applicantIndex, qty: 1, totalPrice: unitPrice });
        });
    } else {
      lines.push({ ...base, applicantIndex: null, qty: count, totalPrice: unitPrice * count });
    }
  });

  return lines;
};

/** What the picked add-ons come to. */
export const addOnsTotal = (addOns, selections) =>
  (addOns || []).reduce(
    (sum, addOn) =>
      sum + addOnPickedCount(addOn, (selections || {})[addOn.id]) * (Number(addOn.price) || 0),
    0
  );

/**
 * A per-runner package that was ticked but nobody was picked for: the buyer
 * opened it meaning to buy, so say so instead of silently charging nothing.
 */
export const firstTickedAddOnWithoutApplicant = (addOns, selections) =>
  (addOns || []).find((addOn) => {
    const selection = (selections || {})[addOn.id];
    return !!addOn.perApplicant && !!selection?.checked && addOnPickedCount(addOn, selection) < 1;
  }) || null;

/**
 * First add-on that was picked but whose required note is still blank, so the
 * caller can point the buyer at it. Returns null when everything is filled in.
 */
export const firstMissingAddOnNote = (addOns, selections) =>
  (addOns || []).find((addOn) => {
    if (!addOn.noteRequired || !addOn.noteLabel) return false;
    const selection = (selections || {})[addOn.id];
    if (addOnPickedCount(addOn, selection) < 1) return false;
    return !selection?.note?.trim();
  }) || null;
