import React, { useEffect, useMemo, useState } from "react";
import { Button, Input, Pagination, Select, Empty, Spin } from "antd";
import {
  SearchOutlined, RightOutlined, UserOutlined, ReloadOutlined, CalendarOutlined,
  CheckCircleFilled, ClockCircleOutlined, ExclamationCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import backOfficeServices from "services/backoffice.services";
import generalService from "services/general.services";
import { SYS_DATE_FORMAT } from "constants/helper";
import PageHeader from "components/pageHeader";
import Pill from "components/pill";

const STATUS_TONE = { SUCCESS: "green", PENDING: "orange", REVIEW: "orange", CANCELLED: "red", FAILED: "red" };
const STATUS_FILTERS = ["", "SUCCESS", "PENDING", "REVIEW", "CANCELLED", "FAILED"];
// Table columns on wide screens (headings and rows share it): order + event · runners · buyer · amount · chevron.
const COLS = "xl:grid-cols-[minmax(210px,0.95fr)_minmax(0,1.3fr)_minmax(0,1fr)_120px_14px]";

/**
 * Admin view of every registration, newest first. Each order is one row that already shows who
 * registered (Thai + English names), the distance, buyer, payment status and amount, so nothing
 * has to be opened or scrolled sideways to read it. Clicking the row opens the full order.
 */
export default function AdminOrderList({ onView }) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState({ q: undefined, status: undefined, eventId: undefined });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);

  const { data, isFetching, refetch } = backOfficeServices.useQueryGetAllPaymentHistory({
    params: filters,
    paging: { page: page - 1, size },
  });
  const orders = data?.content || [];
  const total = data?.totalElements || 0;

  // Every event, for the event filter (page 0 = unpaged).
  const eventPaging = useMemo(() => ({ page: 0, size: 1000, search: [] }), []);
  const { data: events, refetch: loadEvents } = generalService.useQueryGetAllEvents({
    paging: eventPaging,
    queryKey: ["adminOrderEvents"],
  });
  useEffect(() => { loadEvents(); }, [loadEvents]);
  const eventOptions = useMemo(
    () => (events?.content || []).map((e) => ({ value: e.id, label: e.name })),
    [events]
  );

  const apply = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const money = (n) =>
    `${Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${t("general.unitBaht")}`;
  const fmtTime = (d) => (d ? dayjs(d).format("DD/MM/YYYY HH:mm") : "-");
  // React already escapes; i18next's own escaping would print "/" in dates as "&#x2F;".
  const noEsc = { interpolation: { escapeValue: false } };
  const statusText = (s) => t(`back.history.historyList.status.${s}`, { defaultValue: s });

  // One line under the buyer saying where the payment stands, with an icon in the status colour.
  const paymentLine = (o) => {
    const s = o.status?.toUpperCase();
    if (s === "SUCCESS") {
      return {
        icon: <CheckCircleFilled />,
        tone: "text-[#15803d]",
        text: t("back.history.admin.paidAt", {
          time: fmtTime(o.paymentDateTime),
          method: o.paymentMethod ? ` · ${String(o.paymentMethod).toUpperCase()}` : "",
          ...noEsc,
        }),
      };
    }
    if (s === "PENDING" && o.paymentDueDatetime) {
      return { icon: <ClockCircleOutlined />, tone: "text-[#c2410c]", text: t("back.history.admin.payBy", { time: fmtTime(o.paymentDueDatetime), ...noEsc }) };
    }
    if (s === "REVIEW" && o.reviewReason) {
      return { icon: <ExclamationCircleOutlined />, tone: "text-[#c2410c]", text: o.reviewReason };
    }
    return null;
  };

  const open = (e, id) => {
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onView(id);
  };

  /*
   * Wide screens: one table row per order under the column headings, every column sized to its
   * content so nothing stretches into empty space. Narrower screens: the same cells stack into a
   * card with the amount pinned to the top right.
   */
  const renderOrder = (o) => {
    const s = o.status?.toUpperCase();
    const applicants = o.applicants || [];
    const pay = paymentLine(o);
    return (
      <article
        key={o.id}
        role="button"
        tabIndex={0}
        onClick={(e) => open(e, o.id)}
        onKeyDown={(e) => open(e, o.id)}
        className={`group grid grid-cols-[minmax(0,1fr)_auto] ${COLS} xl:grid-rows-[auto_1fr] gap-x-6 gap-y-3 px-4 md:px-5 py-4 border-b border-[#f0f0f2] last:border-b-0 cursor-pointer transition-colors hover:bg-[#f5f8fd] focus-visible:outline-none focus-visible:bg-[#f5f8fd]`}
      >
        {/* Order */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-[15px] text-[#1d1d1f] tabular-nums leading-tight">{o.orderNo}</span>
            <Pill size="sm" tone={STATUS_TONE[s] || "blue"} dot>{statusText(s)}</Pill>
          </div>
          <p className="mt-1 text-[12.5px] text-[#86868b] tabular-nums">{t("back.history.admin.orderedAt", { time: fmtTime(o.createdTime), ...noEsc })}</p>
        </div>

        {/* Amount: top right of the card, last column of the table */}
        <div className="text-right xl:col-start-4 xl:row-start-1">
          <p className="xl:hidden text-[12px] text-[#86868b]">{t("back.history.historyList.columns.amount")}</p>
          <p className="text-[17px] font-bold text-[#1d1d1f] tabular-nums whitespace-nowrap leading-tight">{money(o.amount)}</p>
        </div>

        {/* Event: its own block on a card, under the order number in the table */}
        <div className="col-span-2 xl:col-span-1 xl:col-start-1 xl:row-start-2 xl:-mt-1.5 min-w-0">
          <p className="text-[14px] font-medium text-[#1d1d1f] leading-snug break-words">{o.eventName || "-"}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[#6e6e73]">
            <CalendarOutlined className="text-[12px] text-[#86868b]" />
            {t("back.history.admin.eventDay")} {o.eventDate ? dayjs(o.eventDate).format(SYS_DATE_FORMAT) : "-"}
          </p>
        </div>

        {/* Runners */}
        <div className="col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:row-span-2 min-w-0">
          {applicants.length > 1 && (
            <p className="mb-1.5 text-[12px] text-[#86868b]">{t("back.history.admin.applicants", { count: applicants.length })}</p>
          )}
          <ul className="flex flex-col gap-2.5">
            {applicants.map((a, i) => (
              <li key={i} className="flex items-start gap-2.5 min-w-0">
                <span className="mt-0.5 grid place-items-center w-7 h-7 shrink-0 rounded-full bg-[#eef4ff] text-[#0071e3] text-[12px]">
                  <UserOutlined />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug">
                    <span className="font-semibold text-[14px] text-[#1d1d1f] break-words">{a.name || "-"}</span>
                    {a.eventTypeName ? <Pill size="sm" tone="blue" title={a.eventTypeName}>{a.eventTypeName}</Pill> : null}
                    {a.bibNo ? <Pill size="sm" tone="slate">BIB {a.bibNo}</Pill> : null}
                    {a.isSelf === false ? <Pill size="sm" tone="orange">{t("back.history.historyDetail.friend")}</Pill> : null}
                  </p>
                  {(a.nameEn || a.phone) && (
                    <p className="mt-0.5 text-[13px] text-[#6e6e73] break-words">
                      {a.nameEn}
                      {a.nameEn && a.phone ? <span className="mx-1.5 text-[#c7c7cc]">·</span> : null}
                      {a.phone ? <span className="tabular-nums whitespace-nowrap">{a.phone}</span> : null}
                    </p>
                  )}
                </div>
              </li>
            ))}
            {applicants.length === 0 && <li className="text-[13px] text-[#86868b]">{t("back.history.admin.noRunner")}</li>}
          </ul>
        </div>

        {/* Buyer + payment */}
        <div className="col-span-2 xl:col-span-1 xl:col-start-3 xl:row-start-1 xl:row-span-2 min-w-0 border-t border-dashed border-[#e5e5ea] pt-3 xl:border-0 xl:pt-0">
          {(o.buyerName || o.buyerEmail) && (
            <>
              <p className="xl:hidden text-[12px] text-[#86868b]">{t("back.history.admin.buyer")}</p>
              {o.buyerName ? <p className="text-[14px] text-[#1d1d1f] leading-snug break-words">{o.buyerName}</p> : null}
              {o.buyerEmail ? <p className="text-[13px] text-[#6e6e73] [overflow-wrap:anywhere]">{o.buyerEmail}</p> : null}
            </>
          )}
          {pay ? (
            <p className={`mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug ${pay.tone}`}>
              <span className="mt-[2px] shrink-0 text-[12px]">{pay.icon}</span>
              <span className="min-w-0 break-words">{pay.text}</span>
            </p>
          ) : null}
          <p className="xl:hidden mt-3 flex items-center justify-end gap-1 text-[13px] font-medium text-[#0071e3]">
            {t("back.history.historyList.action.view")} <RightOutlined className="text-[10px]" />
          </p>
        </div>

        <span className="hidden xl:flex xl:col-start-5 xl:row-start-1 xl:row-span-2 self-center text-[12px] text-[#c7c7cc] transition-colors group-hover:text-[#0071e3]">
          <RightOutlined />
        </span>
      </article>
    );
  };

  return (
    <>
      <PageHeader menu="historyList" />
      <div className="bo-card overflow-hidden">
        {/* Filters */}
        <div className="px-4 md:px-5 pt-4 pb-3 border-b border-[#e5e5ea] flex flex-col gap-3">
          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_280px_auto]">
            <Input
              size="large"
              allowClear
              prefix={<SearchOutlined className="text-[#86868b]" />}
              placeholder={t("back.history.admin.searchPlaceholder")}
              value={q}
              onChange={(e) => { setQ(e.target.value); if (!e.target.value) apply({ q: undefined }); }}
              onPressEnter={() => apply({ q: q.trim() || undefined })}
            />
            <Select
              size="large"
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t("back.history.admin.allEvents")}
              options={eventOptions}
              value={filters.eventId}
              onChange={(v) => apply({ eventId: v || undefined })}
            />
            <div className="flex gap-2">
              <Button size="large" type="primary" icon={<SearchOutlined />} onClick={() => apply({ q: q.trim() || undefined })}>
                {t("back.history.historyList.filters.search")}
              </Button>
              <Button size="large" icon={<ReloadOutlined />} onClick={() => refetch()} aria-label="reload" />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((s) => {
              const active = (filters.status || "") === s;
              return (
                <button
                  key={s || "all"}
                  type="button"
                  onClick={() => apply({ status: s || undefined })}
                  className={`h-8 px-3.5 rounded-full border text-[13px] font-medium transition-colors ${active
                    ? "border-[#0071e3] bg-[#0071e3] text-white"
                    : "border-[#d2d2d7] bg-white text-[#1d1d1f] hover:border-[#0071e3]"}`}
                >
                  {s ? statusText(s) : t("back.history.admin.allStatus")}
                </button>
              );
            })}
          </div>
        </div>

        {/* Column headings, wide screens only */}
        {orders.length > 0 && (
          <div className={`hidden xl:grid ${COLS} gap-x-6 px-5 py-2.5 bg-[#fafafc] border-b border-[#e5e5ea] text-[12px] font-medium text-[#86868b]`}>
            <span>{t("back.history.admin.colOrder")} / {t("back.history.admin.colEvent")}</span>
            <span>{t("back.history.admin.colRunners")}</span>
            <span>{t("back.history.admin.colBuyer")}</span>
            <span className="text-right">{t("back.history.historyList.columns.amount")}</span>
            <span />
          </div>
        )}

        {/* Orders */}
        <Spin spinning={isFetching}>
          <div className="min-h-[200px]">
            {orders.length ? orders.map(renderOrder) : (
              !isFetching && <div className="py-12"><Empty description={t("back.history.historyList.empty")} /></div>
            )}
          </div>
        </Spin>

        {total > 0 && (
          <div className="px-4 md:px-5 py-3 border-t border-[#e5e5ea] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13px] text-[#6e6e73]">
              {t("back.history.admin.showing", {
                from: (page - 1) * size + 1,
                to: Math.min(page * size, total),
                total,
              })}
            </span>
            <Pagination
              current={page}
              pageSize={size}
              total={total}
              showSizeChanger
              pageSizeOptions={["20", "50", "100"]}
              onChange={(p, ps) => { setPage(ps !== size ? 1 : p); setSize(ps); }}
            />
          </div>
        )}
      </div>
    </>
  );
}
