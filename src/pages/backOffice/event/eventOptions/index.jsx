import { Button, Card, Row, Col, Popover, Tag } from "antd";
import CommonForm from "components/commonForm";
import { BranchesOutlined, CloseOutlined, PlusOutlined } from "@ant-design/icons";
import FloatingLabel from "components/floatingLabel";
import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import { useWatch } from "antd/es/form/Form";
import { acceptedLabel, followUpOf, MAX_FOLLOW_UP_FILES } from "utils/followUp";

const NONE = "NONE";

/** One line under the settings that says, in plain words, what the runner will get. */
const followUpSummary = (fu, t) => {
  if (!fu) return t("back.event.form.followUpSummaryNone");
  const what =
    fu.type === "FILE"
      ? t("back.event.form.followUpSummaryFile", { max: fu.maxFiles || 1, types: acceptedLabel(fu) })
      : fu.type === "TEXT"
        ? t("back.event.form.followUpSummaryText")
        : t("back.event.form.followUpSummaryChoice", { count: (fu.choices || []).filter((c) => c?.value).length });
  return `${what} · ${t(fu.required ? "back.event.form.followUpSummaryRequired" : "back.event.form.followUpSummaryOptional")}`;
};

/** "เมื่อเลือกคำตอบนี้" box: what the runner must do next after picking this answer. */
const FollowUpEditor = ({ name, option, t }) => {
  const fu = option?.followUp;
  const type = fu?.type;
  const labelPlaceholder = {
    FILE: t("back.event.form.followUpFile"),
    TEXT: t("back.event.form.followUpDefaultText"),
    CHOICE: t("back.event.form.followUpDefaultChoice"),
  }[type];

  return (
    <div className="rounded-xl bg-[#f5f5f7] px-3 pt-3 pb-1 mt-1">
      <div className="text-[13px] font-semibold text-[#1d1d1f] mb-2">
        <BranchesOutlined className="mr-1 text-[#0071e3]" />{t("back.event.form.followUpTitle")}
      </div>
      <Row gutter={8}>
        <Col xs={24}>
          <CommonForm.Item
            name={[name, "followUp", "type"]}
            getValueProps={(v) => ({ value: v || NONE })}
            normalize={(v) => (v === NONE ? undefined : v)}
          >
            <FloatingLabel
              type="select"
              label={t("back.event.form.followUpType")}
              allowClear={false}
              options={[
                { value: NONE, label: t("back.event.form.followUpNone") },
                { value: "FILE", label: t("back.event.form.followUpFile") },
                { value: "TEXT", label: t("back.event.form.followUpText") },
                { value: "CHOICE", label: t("back.event.form.followUpChoice") },
              ]}
            />
          </CommonForm.Item>
        </Col>
      </Row>

      {type && (
        <Row gutter={8}>
          <Col xs={12}>
            <CommonForm.Item name={[name, "followUp", "label"]}>
              <FloatingLabel label={t("back.event.form.followUpLabel")} placeholder={labelPlaceholder} />
            </CommonForm.Item>
          </Col>
          <Col xs={12}>
            <CommonForm.Item name={[name, "followUp", "labelEn"]}>
              <FloatingLabel label={t("back.event.form.followUpLabelEn")} />
            </CommonForm.Item>
          </Col>
        </Row>
      )}

      {type === "FILE" && (
        <Row gutter={8}>
          <Col xs={12}>
            <CommonForm.Item name={[name, "followUp", "maxFiles"]} initialValue={1}
              rules={[{ required: true, message: t("back.event.form.followUpMaxFiles") }]}>
              <FloatingLabel type="number" label={t("back.event.form.followUpMaxFiles")} required
                min={1} max={MAX_FOLLOW_UP_FILES} precision={0} />
            </CommonForm.Item>
          </Col>
          <Col xs={12}>
            <CommonForm.Item name={[name, "followUp", "accept"]} initialValue="IMAGE">
              <FloatingLabel type="select" label={t("back.event.form.followUpAccept")} allowClear={false}
                options={[
                  { value: "IMAGE", label: t("back.event.form.acceptImage") },
                  { value: "IMAGE_PDF", label: t("back.event.form.acceptImagePdf") },
                ]} />
            </CommonForm.Item>
          </Col>
        </Row>
      )}

      {type === "CHOICE" && (
        <CommonForm.List
          name={[name, "followUp", "choices"]}
          initialValue={[{}]}
          rules={[{
            validator: (_r, list) => ((list || []).some((c) => c?.value?.trim())
              ? Promise.resolve()
              : Promise.reject(new Error(t("back.event.form.choiceRequired")))),
          }]}
        >
          {(choiceFields, { add, remove }, { errors }) => (
            <div className="mb-2">
              <div className="text-xs text-[#6e6e73] mb-3">{t("back.event.form.followUpChoices")}</div>
              {choiceFields.map(({ key, name: c }) => (
                <Row gutter={8} key={key} align="middle">
                  <Col flex="1">
                    <CommonForm.Item name={[c, "value"]}>
                      <FloatingLabel label={t("back.event.form.option")} />
                    </CommonForm.Item>
                  </Col>
                  <Col flex="1">
                    <CommonForm.Item name={[c, "valueEn"]}>
                      <FloatingLabel label={t("back.event.form.optionEn")} />
                    </CommonForm.Item>
                  </Col>
                  <Col flex="none" className="pb-3">
                    <CloseOutlined className="text-[#6e6e73] cursor-pointer" onClick={() => remove(c)} />
                  </Col>
                </Row>
              ))}
              <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => add({})}>
                {t("back.event.form.addChoice")}
              </Button>
              <CommonForm.ErrorList errors={errors} />
            </div>
          )}
        </CommonForm.List>
      )}

      {type && (
        <CommonForm.Item name={[name, "followUp", "required"]} initialValue={true}>
          <FloatingLabel type="switch" label={t("back.event.form.followUpRequired")} />
        </CommonForm.Item>
      )}

      <p className="m-0 mb-2 text-xs text-[#6e6e73]">{followUpSummary(followUpOf(option), t)}</p>
    </div>
  );
};

const EventOptions = ({ form, fieldName = [] }) => {
  const { t } = useTranslation();
  const namePath = [fieldName[fieldName.length - 1], "options"];
  const options = useWatch(fieldName.length > 2 ? ["eventTypes", ...fieldName, "options"] : [...fieldName, "options"], form) || [];
  const isAddDisabled = useMemo(() => {
    const last = options[options?.length - 1];

    if (last?.inputType === "FREE_TEXT") {
      return false;
    }

    return (
      options.length > 0 &&
      (!last?.value)
    );
  }, [options]);

  return (
    <CommonForm.List name={namePath}>
      {(optFields, { add, remove }) => (
        <>
          {optFields.map(({ key, name }) => {
            const currentOption = options?.[name];
            const isFreeText = currentOption?.inputType === "FREE_TEXT";
            const hasFollowUp = !!followUpOf(currentOption);

            return (
              <Card
                key={`event-options-${key}`}
                className="!mb-3"
                size="small"
                title={t("back.event.form.answer", { number: name + 1 })}
                extra={
                  <span className="flex items-center gap-2">
                    {hasFollowUp && <Tag color="green" className="!m-0">{t("back.event.form.hasCondition")}</Tag>}
                    <Popover content={t("general.buttonDelete")}>
                      <CloseOutlined onClick={() => remove(name)} />
                    </Popover>
                  </span>
                }
              >
                <Row gutter={8} align="middle" className="mb-2">
                  <Col xs={24}>
                    <CommonForm.Item
                      name={[name, "inputType"]}
                    >
                      <FloatingLabel
                        type="select"
                        label={t("back.event.form.answerType")}
                        options={[
                          { label: t("back.event.form.fixedValue"), value: "FIXED" },
                          { label: t("back.event.form.freeText"), value: "FREE_TEXT" },
                        ]}
                        allowClear={false}
                      />
                    </CommonForm.Item>
                  </Col>
                </Row>
                {!isFreeText && (
                  <Row gutter={8} align="middle" className="mb-2">
                    <Col xs={12}>
                      <CommonForm.Item
                        name={[name, "value"]}
                        rules={[{ required: true, message: t("required.optionValue") }]}
                      >
                        <FloatingLabel label={t("back.event.form.option")} required />
                      </CommonForm.Item>
                    </Col>
                    <Col xs={12}>
                      <CommonForm.Item name={[name, "valueEn"]}>
                        <FloatingLabel label={t("back.event.form.optionEn")} />
                      </CommonForm.Item>
                    </Col>
                  </Row>
                )}
                {!isFreeText && <FollowUpEditor name={name} option={currentOption} t={t} />}
                {isFreeText && (
                  <Row gutter={8} align="middle" className="mb-2">
                    <Col xs={12}>
                      <CommonForm.Item name={[name, "value"]}>
                        <FloatingLabel label={t("back.event.form.placeholder")} />
                      </CommonForm.Item>
                    </Col>
                    <Col xs={12}>
                      <CommonForm.Item name={[name, "valueEn"]}>
                        <FloatingLabel label={t("back.event.form.placeholderEn")} />
                      </CommonForm.Item>
                    </Col>
                  </Row>
                )}
              </Card>
            );
          })}
          <CommonForm.Item>
            <Button
              type="dashed"
              icon={<PlusOutlined />}
              onClick={() => add({ inputType: "FIXED" })}
              disabled={isAddDisabled}
              block
            >
              {t("back.event.form.addOption")}
            </Button>
          </CommonForm.Item>
        </>
      )}
    </CommonForm.List>
  );
};

export default EventOptions;
