import React, { useState } from "react";
import { Button, DatePicker, Modal } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import fileService from "services/file.services";
import { AlertError } from "components/alert";
import { SYS_DATE_FORMAT } from "constants/helper";

// Default to last month: tax filings (ภ.ง.ด.) are monthly.
const lastMonth = () => {
  const start = dayjs().subtract(1, "month").startOf("month");
  return [start, start.endOf("month")];
};

/** Admin modal: pick a payment-date range and download the organizer tax workbook. */
export default function TaxExport({ open, onClose }) {
  const { t } = useTranslation();
  const [range, setRange] = useState(lastMonth);
  const { mutateAsync: download, isPending } = fileService.useMutationDownloadOrganizerTaxExcel();

  const presets = [
    { label: t("back.report.ui.filter.presets.thisMonth"), value: [dayjs().startOf("month"), dayjs().endOf("month")] },
    { label: t("back.report.ui.filter.presets.lastMonth"), value: lastMonth() },
    { label: t("back.report.ui.filter.presets.thisYear"), value: [dayjs().startOf("year"), dayjs().endOf("year")] },
  ];

  const handleDownload = async () => {
    try {
      await download({
        startDate: range[0].startOf("day").toISOString(),
        endDate: range[1].endOf("day").toISOString(),
      });
      onClose();
    } catch {
      AlertError({ text: t("back.organizerTax.exportFailed") });
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={t("back.organizerTax.exportTitle")}
      footer={[
        <Button key="cancel" onClick={onClose}>{t("general.cancel")}</Button>,
        <Button
          key="download"
          type="primary"
          icon={<DownloadOutlined />}
          loading={isPending}
          disabled={!range?.[0] || !range?.[1]}
          onClick={handleDownload}
        >
          {t("back.organizerTax.exportDownload")}
        </Button>,
      ]}
      destroyOnHidden
    >
      <p className="text-sm text-[#6e6e73] mb-4">{t("back.organizerTax.exportDesc")}</p>
      <label htmlFor="tax-export-range" className="block text-sm font-semibold mb-1.5">
        {t("back.organizerTax.exportPeriod")}
      </label>
      <DatePicker.RangePicker
        id="tax-export-range"
        className="w-full"
        format={SYS_DATE_FORMAT}
        value={range}
        onChange={setRange}
        presets={presets}
        allowClear={false}
      />
    </Modal>
  );
}
