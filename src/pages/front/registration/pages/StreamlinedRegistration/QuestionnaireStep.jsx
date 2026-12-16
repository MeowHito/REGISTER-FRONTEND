import Pill from "components/pill";
import React from "react";
import { Checkbox, Input, Rate, Select, Upload } from "antd";
import { PaperClipOutlined, UploadOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import CommonForm from "components/commonForm";
import { dummyRequest } from "hooks/dummyRequest";
import { getPublicUrl } from "utils/fileUtils";
import { inputCls, selectCls, fieldItemCls } from "./theme";
import useBilingual from "./useBilingual";
import { questionsFor } from "./questionnaire";
import { isPhotoOption, PHOTO_REQUIRED } from "utils/answerPhoto";

/** Questions grouped under their sponsor section (sections first, plain questions last). */
const groupBySection = (event, questions) => {
  const sections = [...(event?.questionSections || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const groups = sections
    .map((s) => ({ section: s, questions: questions.filter((q) => q.sectionId === s.id) }))
    .filter((g) => g.questions.length > 0);
  const plain = questions.filter((q) => !q.sectionId || !sections.some((s) => s.id === q.sectionId));
  if (plain.length) groups.push({ section: null, questions: plain });
  return groups;
};

const Label = ({ children, required }) => (
  <label className="block text-sm font-bold text-[#3f4850] mb-1">
    {children}{required ? <span className="text-[#ba1a1a] ml-0.5">*</span> : null}
  </label>
);

const SectionLogo = ({ section }) => {
  const [url, setUrl] = React.useState(null);
  React.useEffect(() => {
    let alive = true;
    if (section?.logoUrl) {
      getPublicUrl({ key: section.logoUrl, prefix: section.prefixPath || "event", isPublic: true })
        .then((u) => alive && setUrl(u))
        .catch(() => {});
    }
    return () => { alive = false; };
  }, [section?.logoUrl, section?.prefixPath]);
  if (!url) return null;
  return <img src={url} alt={section.title} className="h-12 max-w-[160px] object-contain" />;
};

/**
 * Photo for a "fixed text + attach photo" answer (e.g. "I came last year" → last year's photo).
 * Kept as an antd fileList until checkout uploads it (see StreamlinedRegistration.uploadImageAnswers).
 */
const AttachmentUpload = ({ name, required, bi, t, className = "" }) => (
  <div className={`rounded-lg border border-dashed border-[#bfc7d2] bg-[#f7f9fb] px-3 pt-2 ${className}`}>
    <div className="text-[13px] font-bold text-[#3f4850] mb-1">
      <PaperClipOutlined className="mr-1" />{bi("back.event.form.attachPhoto")}
      {required
        ? <span className="text-[#ba1a1a] ml-0.5">*</span>
        : <span className="font-normal text-[#6f7882] ml-1">{bi("back.event.form.attachPhotoOptional")}</span>}
    </div>
    <CommonForm.Item name={name} className={fieldItemCls}
      valuePropName="fileList" getValueFromEvent={(e) => (Array.isArray(e) ? e : e?.fileList)}
      rules={required ? [{ validator: (_r, v) => ((Array.isArray(v) && v.length) || (typeof v === "string" && v)
        ? Promise.resolve() : Promise.reject(new Error(bi("back.event.form.attachPhotoRequired")))) }] : []}>
      <OnePhotoUpload label={t("general.uploadImg")} />
    </CommonForm.Item>
  </div>
);

/** One picture: the add button disappears once a photo is in (remove it from the preview to change it). */
const OnePhotoUpload = ({ fileList, onChange, label }) => (
  <Upload customRequest={dummyRequest} listType="picture-card" maxCount={1} accept="image/png, image/jpeg, image/webp"
    fileList={fileList} onChange={onChange}>
    {fileList?.length ? null : <div><UploadOutlined className="mb-1" /><p className="m-0 text-[13px]">{label}</p></div>}
  </Upload>
);

const Question = ({ field, index, lang, bi, t }) => {
  const title = lang === "en" ? field.titleEn || field.title : field.title;
  const base = ["applicants", index, "selectionAnswers", field.id];
  const requiredRule = field.required ? [{ required: true, message: bi("required.selectionField", { title }) }] : [];
  const optLabel = (o) => (lang === "en" ? o.valueEn || o.value : o.value);
  const options = [...(field.options || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const fixed = options.filter((o) => o.inputType !== "FREE_TEXT");
  const freeText = options.find((o) => o.inputType === "FREE_TEXT");
  const photoIds = new Set(options.filter(isPhotoOption).map((o) => o.id));
  const photoRequired = (id) => options.some((o) => o.id === id && o.inputType === PHOTO_REQUIRED);
  // Free-text and photo answers need the { selected, ... } shape to hang their extra value on.
  const objectShape = !!freeText || photoIds.size > 0;

  if (field.type === "TEXT") {
    return (
      <div>
        <Label required={field.required}>{title}</Label>
        <CommonForm.Item name={base} className={fieldItemCls} rules={requiredRule}>
          <Input.TextArea rows={2} className="!rounded-lg !border-[#bfc7d2] !text-base" allowClear />
        </CommonForm.Item>
      </div>
    );
  }
  if (field.type === "RATING") {
    return (
      <div>
        <Label required={field.required}>{title}</Label>
        <CommonForm.Item name={base} className={fieldItemCls} rules={requiredRule}>
          <Rate allowClear={!field.required} className="!text-2xl" />
        </CommonForm.Item>
        <p className="text-[13px] text-[#3f4850]">{bi("back.reg.form.ratingHint")}</p>
      </div>
    );
  }
  if (field.type === "IMAGE") {
    return (
      <div>
        <Label required={field.required}>{title}</Label>
        <CommonForm.Item name={base} className={fieldItemCls} rules={requiredRule}
          valuePropName="fileList" getValueFromEvent={(e) => (Array.isArray(e) ? e : e?.fileList)}>
          <Upload customRequest={dummyRequest} listType="picture-card" maxCount={1} accept="image/png, image/jpeg, image/webp">
            <div><UploadOutlined className="mb-1" /><p className="m-0 text-[13px]">{t("general.uploadImg")}</p></div>
          </Upload>
        </CommonForm.Item>
      </div>
    );
  }
  if (field.type === "MULTIPLE") {
    return (
      <div>
        <Label required={field.required}>{title}</Label>
        <CommonForm.Item name={[...base, "selected"]} className={fieldItemCls} rules={requiredRule}>
          <Checkbox.Group className="!flex !flex-col gap-2">
            {options.map((o) => (
              <div key={o.id}>
                <Checkbox value={o.id}>{o.inputType === "FREE_TEXT" ? (optLabel(o) || bi("back.event.form.other")) : optLabel(o)}</Checkbox>
                {o.inputType === "FREE_TEXT" && (
                  <CommonForm.Item noStyle shouldUpdate={(p, c) =>
                    JSON.stringify(p?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected)
                    !== JSON.stringify(c?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected)}>
                    {({ getFieldValue }) => {
                      const sel = getFieldValue([...base, "selected"]) || [];
                      if (!sel.includes(o.id)) return null;
                      return (
                        <CommonForm.Item name={[...base, "freeTextValues", o.id]} className={`${fieldItemCls} ml-6 mt-1`}
                          rules={field.required ? [{ required: true, message: bi("required.freeTextAnswer") }] : []}>
                          <Input className={inputCls} placeholder={optLabel(o) || bi("back.event.form.enterText")} allowClear />
                        </CommonForm.Item>
                      );
                    }}
                  </CommonForm.Item>
                )}
                {photoIds.has(o.id) && (
                  <CommonForm.Item noStyle shouldUpdate={(p, c) =>
                    JSON.stringify(p?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected)
                    !== JSON.stringify(c?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected)}>
                    {({ getFieldValue }) => {
                      const sel = getFieldValue([...base, "selected"]) || [];
                      if (!sel.includes(o.id)) return null;
                      return <AttachmentUpload name={[...base, "attachments", o.id]} required={photoRequired(o.id)} bi={bi} t={t} className="ml-6 mt-1" />;
                    }}
                  </CommonForm.Item>
                )}
              </div>
            ))}
          </Checkbox.Group>
        </CommonForm.Item>
      </div>
    );
  }
  // SINGLE
  const selectOptions = [
    ...fixed.map((o) => ({ value: o.id, label: optLabel(o) })),
    ...(freeText ? [{ value: freeText.id, label: optLabel(freeText) || bi("back.event.form.other") }] : []),
  ];
  return (
    <div>
      <Label required={field.required}>{title}</Label>
      <CommonForm.Item name={objectShape ? [...base, "selected"] : base} className={fieldItemCls} rules={requiredRule}>
        <Select className={selectCls} options={selectOptions} allowClear placeholder={bi("back.event.form.selectOption", { title })}
          getPopupContainer={(n) => n.parentNode} />
      </CommonForm.Item>
      {freeText && (
        <CommonForm.Item noStyle shouldUpdate={(p, c) =>
          p?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected !== c?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected}>
          {({ getFieldValue }) => {
            if (getFieldValue([...base, "selected"]) !== freeText.id) return null;
            return (
              <CommonForm.Item name={[...base, "freeText"]} className={`${fieldItemCls} mt-2`}
                rules={field.required ? [{ required: true, message: bi("required.freeTextAnswer") }] : []}>
                <Input className={inputCls} placeholder={bi("back.event.form.enterText")} allowClear />
              </CommonForm.Item>
            );
          }}
        </CommonForm.Item>
      )}
      {photoIds.size > 0 && (
        <CommonForm.Item noStyle shouldUpdate={(p, c) =>
          p?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected !== c?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected}>
          {({ getFieldValue }) => {
            const sel = getFieldValue([...base, "selected"]);
            if (!photoIds.has(sel)) return null;
            return <AttachmentUpload key={sel} name={[...base, "attachments", sel]} required={photoRequired(sel)} bi={bi} t={t} className="mt-2" />;
          }}
        </CommonForm.Item>
      )}
    </div>
  );
};

/** Per-applicant card with every extra question, grouped under sponsor sections. */
const QuestionnaireStep = ({ index, ticketLabel, event, eventTypeId, lang }) => {
  const { t } = useTranslation();
  const bi = useBilingual();
  const questions = questionsFor(event, eventTypeId);
  if (!questions.length) return null;
  const groups = groupBySection(event, questions);

  return (
    <div className="rounded-xl border border-[#bfc7d2] bg-white overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#e5e9eb] bg-[#f1f4f6]">
        <span className="font-bold text-[#181c1e] shrink-0 whitespace-nowrap">{t("back.reg.common.applicantInfo")} #{index + 1}</span>
        {ticketLabel ? <Pill tone="solid" title={ticketLabel} className="max-w-[60vw]">{ticketLabel}</Pill> : null}
      </div>
      <div className="p-4 space-y-6">
        {groups.map(({ section, questions: qs }, gi) => (
          <div key={section?.id || `plain-${gi}`} className={section ? "rounded-xl border border-[#e5e9eb] p-4 space-y-4" : "space-y-4"}>
            {section && (
              <div className="flex items-center gap-3 border-b border-[#e5e9eb] pb-3">
                <SectionLogo section={section} />
                <div>
                  <div className="font-bold text-[#181c1e]">{lang === "en" ? section.titleEn || section.title : section.title}</div>
                  {section.description ? <div className="text-[13px] text-[#3f4850]">{section.description}</div> : null}
                </div>
              </div>
            )}
            {qs.map((q) => <Question key={q.id} field={q} index={index} lang={lang} bi={bi} t={t} />)}
          </div>
        ))}
      </div>
    </div>
  );
};

export default QuestionnaireStep;
