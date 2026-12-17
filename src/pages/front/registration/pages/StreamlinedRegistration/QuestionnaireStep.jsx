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
import { acceptedLabel, acceptedTypes, followUpOf, isAcceptedFile } from "utils/followUp";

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

export const MAX_FILE_MB = 10;
const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1);

/**
 * Files for a FILE follow-up. Each picked file is checked at once (type, size, how many) and a
 * refused one never enters the list; the reason is shown right under the box.
 * The add button disappears once the organizer's limit is reached.
 */
const FilesUpload = ({ fileList, onChange, max, fu, bi, label }) => {
  const [refused, setRefused] = React.useState([]);
  const allowed = acceptedTypes(fu);
  const types = acceptedLabel(fu);
  const reasonFor = (file, batch) => {
    if (!isAcceptedFile(file, fu)) return bi("back.event.form.fileTypeInvalid", { name: file.name, types });
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      return bi("back.event.form.fileTooLarge", { name: file.name, size: mb(file.size), max: MAX_FILE_MB });
    }
    const okBefore = batch.slice(0, batch.indexOf(file)).filter((f) => !f.__refused).length;
    if ((fileList?.length || 0) + okBefore >= max) return bi("back.event.form.fileTooMany", { name: file.name, max });
    return null;
  };
  return (
    <>
      <Upload customRequest={dummyRequest} listType="picture-card" multiple={max > 1}
        accept={allowed.join(",")} fileList={fileList}
        beforeUpload={(file, batch) => {
          if (batch.indexOf(file) === 0) setRefused([]);
          const reason = reasonFor(file, batch);
          if (!reason) return true;
          file.__refused = true;
          setRefused((r) => [...r, reason]);
          return Upload.LIST_IGNORE;
        }}
        onChange={(e) => { if (e.file?.status === "removed") setRefused([]); onChange?.(e); }}>
        {(fileList?.length || 0) >= max ? null : <div><UploadOutlined className="mb-1" /><p className="m-0 text-[13px]">{label}</p></div>}
      </Upload>
      {refused.map((r, i) => <p key={i} className="m-0 mb-1 text-[13px] text-[#ba1a1a]">{r}</p>)}
    </>
  );
};

/**
 * What a picked answer asks next (organizer's option.followUp): attach files, type a detail or pick
 * from a list. Files stay an antd fileList until checkout uploads them (StreamlinedRegistration.uploadImageAnswers).
 */
const FollowUpField = ({ fu, name, lang, bi, t, className = "" }) => {
  const custom = lang === "en" ? fu.labelEn || fu.label : fu.label;
  const fallback = { FILE: "back.event.form.followUpFile", TEXT: "back.event.form.followUpDefaultText",
    CHOICE: "back.event.form.followUpDefaultChoice" }[fu.type];
  const required = !!fu.required;
  const head = (
    <div className="text-[13px] font-bold text-[#3f4850] mb-1">
      {fu.type === "FILE" && <PaperClipOutlined className="mr-1" />}{custom || bi(fallback)}
      {required
        ? <span className="text-[#ba1a1a] ml-0.5">*</span>
        : <span className="font-normal text-[#6f7882] ml-1">{bi("back.event.form.attachPhotoOptional")}</span>}
    </div>
  );
  const answerRule = required
    ? [{ required: true, whitespace: true, message: bi("back.event.form.followUpAnswerRequired", { label: custom || bi(fallback) }) }]
    : [];

  let input;
  if (fu.type === "FILE") {
    const max = fu.maxFiles || 1;
    const types = acceptedLabel(fu);
    input = (
      <>
        <p className="m-0 mb-1 text-xs text-[#6f7882]">{bi("back.event.form.fileHint", { max, types, size: MAX_FILE_MB })}</p>
        <CommonForm.Item name={name} className={fieldItemCls}
          valuePropName="fileList" getValueFromEvent={(e) => (Array.isArray(e) ? e : e?.fileList)}
          rules={[{ validator: (_r, v) => {
            // Backstop (e.g. files restored from a saved draft); new picks are checked in FilesUpload.
            const list = Array.isArray(v) ? v : [];
            if (required && !list.length) return Promise.reject(new Error(bi("back.event.form.fileRequired")));
            if (list.length > max) return Promise.reject(new Error(bi("back.event.form.fileMax", { max })));
            for (const f of list.map((x) => x?.originFileObj).filter(Boolean)) {
              if (!isAcceptedFile(f, fu)) return Promise.reject(new Error(bi("back.event.form.fileTypeInvalid", { name: f.name, types })));
              if (f.size > MAX_FILE_MB * 1024 * 1024) {
                return Promise.reject(new Error(bi("back.event.form.fileTooLarge", { name: f.name, size: mb(f.size), max: MAX_FILE_MB })));
              }
            }
            return Promise.resolve();
          } }]}>
          <FilesUpload max={max} fu={fu} bi={bi} label={t("general.uploadImg")} />
        </CommonForm.Item>
      </>
    );
  } else if (fu.type === "TEXT") {
    input = (
      <CommonForm.Item name={name} className={fieldItemCls} rules={answerRule}>
        <Input className={inputCls} allowClear />
      </CommonForm.Item>
    );
  } else {
    const choices = (fu.choices || []).filter((c) => c?.value)
      .map((c) => ({ value: c.value, label: lang === "en" ? c.valueEn || c.value : c.value }));
    input = (
      <CommonForm.Item name={name} className={fieldItemCls} rules={answerRule}>
        <Select className={selectCls} options={choices} allowClear placeholder={custom || bi(fallback)}
          getPopupContainer={(n) => n.parentNode} />
      </CommonForm.Item>
    );
  }
  return (
    <div className={`rounded-lg border border-dashed border-[#bfc7d2] bg-[#f7f9fb] px-3 pt-2 ${className}`}>
      {head}
      {input}
    </div>
  );
};

const Question = ({ field, index, lang, bi, t }) => {
  const title = lang === "en" ? field.titleEn || field.title : field.title;
  const base = ["applicants", index, "selectionAnswers", field.id];
  const requiredRule = field.required ? [{ required: true, message: bi("required.selectionField", { title }) }] : [];
  const optLabel = (o) => (lang === "en" ? o.valueEn || o.value : o.value);
  const options = [...(field.options || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const fixed = options.filter((o) => o.inputType !== "FREE_TEXT");
  const freeText = options.find((o) => o.inputType === "FREE_TEXT");
  const followUps = new Map(options.map((o) => [o.id, followUpOf(o)]).filter(([, fu]) => fu));
  // Free-text and follow-up answers need the { selected, ... } shape to hang their extra value on.
  const objectShape = !!freeText || followUps.size > 0;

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
                {followUps.has(o.id) && (
                  <CommonForm.Item noStyle shouldUpdate={(p, c) =>
                    JSON.stringify(p?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected)
                    !== JSON.stringify(c?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected)}>
                    {({ getFieldValue }) => {
                      const sel = getFieldValue([...base, "selected"]) || [];
                      if (!sel.includes(o.id)) return null;
                      return <FollowUpField fu={followUps.get(o.id)} name={[...base, "followUps", o.id]}
                        lang={lang} bi={bi} t={t} className="ml-6 mt-1" />;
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
      {followUps.size > 0 && (
        <CommonForm.Item noStyle shouldUpdate={(p, c) =>
          p?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected !== c?.applicants?.[index]?.selectionAnswers?.[field.id]?.selected}>
          {({ getFieldValue }) => {
            const sel = getFieldValue([...base, "selected"]);
            if (!followUps.has(sel)) return null;
            return <FollowUpField key={sel} fu={followUps.get(sel)} name={[...base, "followUps", sel]}
              lang={lang} bi={bi} t={t} className="mt-2" />;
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
