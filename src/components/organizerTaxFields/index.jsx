import React, { useEffect } from "react";
import { Col, Input, Radio, Row, Select } from "antd";
import { useTranslation } from "react-i18next";
import CommonForm from "components/commonForm";
import FloatingLabel from "components/floatingLabel";
import { thaiBankOptions } from "constants/thaiBanks";
import { validateIDCard } from "utils/validate";

import { BANK_FIELDS, HEAD_OFFICE } from "./taxFields";

// An organizer's tax and payout details (all optional). The tax address is the user's ordinary
// address block, rendered by the page next to this. Stored on the user; the backend re-validates.

const digitsOnly = (max) => (v) => (v ? String(v).replace(/\D/g, "").slice(0, max) : v);

/**
 * @param variant "floating" (back office FloatingLabel inputs) or "plain" (label above, auth pages)
 */
export default function OrganizerTaxFields({ form, variant = "floating", gutter = 16 }) {
  const { t, i18n } = useTranslation();
  const taxpayerType = CommonForm.useWatch("taxpayerType", form);
  const juristic = taxpayerType === "JURISTIC";
  const plain = variant === "plain";

  // A juristic person defaults to head office; an individual has no branch.
  useEffect(() => {
    if (juristic && !form.getFieldValue("branchCode")) form.setFieldValue("branchCode", HEAD_OFFICE);
    if (taxpayerType === "INDIVIDUAL" && form.getFieldValue("branchCode")) form.setFieldValue("branchCode", null);
  }, [juristic, taxpayerType, form]);

  const typeOptions = [
    { value: "INDIVIDUAL", label: t("back.organizerTax.individual") },
    { value: "JURISTIC", label: t("back.organizerTax.juristic") },
  ];
  const bankOptions = thaiBankOptions(i18n.language);

  // One bank field filled means all three are needed, or the payout can't be made.
  const bankRule = ({ getFieldValue }) => ({
    validator(_, value) {
      const anyFilled = BANK_FIELDS.some((k) => !!getFieldValue(k));
      return anyFilled && !value
        ? Promise.reject(new Error(t("back.organizerTax.bankIncomplete")))
        : Promise.resolve();
    },
  });

  const fields = {
    taxpayerType: {
      name: "taxpayerType",
      label: t("back.organizerTax.taxpayerType"),
      input: plain
        ? <Radio.Group optionType="button" buttonStyle="solid" options={typeOptions} />
        : <FloatingLabel type="radio" size="large" label={t("back.organizerTax.taxpayerType")} options={typeOptions} />,
    },
    taxId: {
      name: "taxId",
      label: t("back.organizerTax.taxId"),
      normalize: digitsOnly(13),
      rules: [{
        validator: (_, v) => !v || validateIDCard(v)
          ? Promise.resolve()
          : Promise.reject(new Error(t("back.organizerTax.taxIdInvalid"))),
      }],
      input: plain
        ? <Input size="large" inputMode="numeric" maxLength={13} placeholder={t("back.organizerTax.taxIdPlaceholder")} />
        : <FloatingLabel size="large" inputMode="numeric" maxLength={13} label={t("back.organizerTax.taxId")} />,
    },
    branchCode: {
      name: "branchCode",
      label: t("back.organizerTax.branchCode"),
      normalize: digitsOnly(5),
      extra: <span className="text-xs text-[#6e6e73]">{t("back.organizerTax.branchHint")}</span>,
      rules: [{ pattern: /^\d{1,5}$/, message: t("back.organizerTax.branchInvalid") }],
      input: plain
        ? <Input size="large" inputMode="numeric" maxLength={5} placeholder={HEAD_OFFICE} />
        : <FloatingLabel size="large" inputMode="numeric" maxLength={5} label={t("back.organizerTax.branchCode")} />,
    },
    bankName: {
      name: "bankName",
      label: t("back.organizerTax.bankName"),
      dependencies: ["bankAccountName", "bankAccountNo"],
      rules: [bankRule],
      input: plain
        ? <Select size="large" showSearch allowClear options={bankOptions} placeholder={t("back.organizerTax.bankPlaceholder")} />
        : <FloatingLabel type="select" size="large" showSearch allowClear options={bankOptions} label={t("back.organizerTax.bankName")} />,
    },
    bankAccountName: {
      name: "bankAccountName",
      label: t("back.organizerTax.bankAccountName"),
      dependencies: ["bankName", "bankAccountNo"],
      rules: [bankRule],
      input: plain
        ? <Input size="large" maxLength={150} placeholder={t("back.organizerTax.bankAccountNamePlaceholder")} />
        : <FloatingLabel size="large" maxLength={150} label={t("back.organizerTax.bankAccountName")} />,
    },
    bankAccountNo: {
      name: "bankAccountNo",
      label: t("back.organizerTax.bankAccountNo"),
      normalize: digitsOnly(15),
      dependencies: ["bankName", "bankAccountName"],
      rules: [bankRule, { pattern: /^\d{10,15}$/, message: t("back.organizerTax.bankAccountNoInvalid") }],
      input: plain
        ? <Input size="large" inputMode="numeric" maxLength={15} placeholder="1234567890" />
        : <FloatingLabel size="large" inputMode="numeric" maxLength={15} label={t("back.organizerTax.bankAccountNo")} />,
    },
  };

  const item = ({ name, label, input, ...props }) => (
    <CommonForm.Item key={name} name={name} label={plain ? label : undefined} {...props}>
      {input}
    </CommonForm.Item>
  );

  if (plain) {
    return (
      <div className="flex flex-col">
        {item(fields.taxpayerType)}
        <div className={`grid grid-cols-1 ${juristic ? "sm:grid-cols-[1fr_9rem]" : ""} sm:gap-x-4`}>
          {item(fields.taxId)}
          {juristic && item(fields.branchCode)}
        </div>
        {item(fields.bankName)}
        <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4">
          {item(fields.bankAccountName)}
          {item(fields.bankAccountNo)}
        </div>
      </div>
    );
  }

  return (
    <>
      <Row gutter={gutter}>
        <Col xs={24} md={8}>{item(fields.taxpayerType)}</Col>
        <Col xs={24} md={juristic ? 10 : 16}>{item(fields.taxId)}</Col>
        {juristic && <Col xs={24} md={6}>{item(fields.branchCode)}</Col>}
      </Row>
      <Row gutter={gutter}>
        <Col xs={24} md={8}>{item(fields.bankName)}</Col>
        <Col xs={24} md={8}>{item(fields.bankAccountName)}</Col>
        <Col xs={24} md={8}>{item(fields.bankAccountNo)}</Col>
      </Row>
    </>
  );
}
