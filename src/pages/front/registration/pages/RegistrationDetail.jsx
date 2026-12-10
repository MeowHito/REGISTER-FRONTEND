import { Fragment, useEffect, useState } from 'react';
import { extraShirtList } from "./StreamlinedRegistration/utils";
import { clearDrafts } from "./StreamlinedRegistration/draftStore";
import { formatPhone } from "constants/phoneCountryCodes";
import { message } from 'antd';
import ConditionChecklist from './ConditionChecklist';
import { CarOutlined, IdcardOutlined, LoadingOutlined, SafetyCertificateOutlined, ShopOutlined, SkinOutlined, TrophyOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import FrontLayout from 'components/frontLayout';
import backOfficeServices from "services/backoffice.services";
import { AlertError, AlertWarning } from 'components/alert';
import dayjs from 'dayjs';
import { getImageFileToUpload, getPublicUrl } from 'utils/fileUtils';
import { useDispatch, useSelector } from 'react-redux';
import { SET_ORDER } from 'store/reducers/contextSlice';
import { SYS_DATE_FORMAT } from 'constants/helper';
import { useTranslation } from 'react-i18next';
import { toStartOfDayISO } from 'utils/format';
import { scrollPageToTop } from 'utils';
import { track, orderItems } from 'utils/analytics';

function addHoursToNow(hours) {
	const now = new Date();
	now.setHours(now.getHours() + hours);
	return now.toISOString();
}

// Review card pieces (tester deck #11, right-hand design): one white card per group with an
// orange-barred heading, label on the left and value on the right.
const DetailSection = ({ icon, title, children }) => (
	<section className="rounded-2xl border border-[#e5e9eb] bg-white p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.08)]">
		<h4 className="mb-2 flex items-center gap-2 border-b border-[#f0f2f4] pb-2.5 text-[15px] font-bold text-[#181c1e]">
			<span className="h-4 w-1 shrink-0 rounded-full bg-[#fe9400]" />
			<span className="text-[#6b7680]">{icon}</span>
			{title}
		</h4>
		<div className="divide-y divide-[#f5f6f7]">{children}</div>
	</section>
);

// Long e-mails may wrap only after "@" or a dot, never in the middle of a word.
const breakableEmail = (email) =>
	String(email || "").replace(/([@.])/g, "$1\u0000").split("\u0000").filter(Boolean).map((part, i) => (
		<span key={i}>{i > 0 ? <wbr /> : null}{part}</span>
	));

const DetailRow = ({ label, children }) => (
	<div className="flex items-start justify-between gap-4 py-2 text-sm">
		<span className="shrink-0 text-[#6b7680]">{label}:</span>
		<span className="min-w-0 break-words text-right font-semibold text-[#181c1e]">{children}</span>
	</div>
);

const RegistrationDetail = () => {
	const { t } = useTranslation();
	const dispatch = useDispatch()
	const order = useSelector(state => state.context.order)
	const eventData = useSelector(state => state.context.eventData)
	const navigate = useNavigate();
	const [applicants, setApplicants] = useState([]);
	const [addOns, setAddOns] = useState([]);
	const [checkedValues, setCheckedValues] = useState([]);
	const [checkboxOptions, setCheckboxOptions] = useState([]);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const totalEventType = applicants.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
	const totalDiscount = applicants.reduce((sum, a) => sum + (Number(a.discountNoShirt) || 0), 0);
	const totalShipping = applicants.reduce((sum, a) => sum + (a.deliveryMethod === 'post' ? a.shippingFee : 0), 0);
	const totalAddOns = addOns.reduce((sum, a) => sum + (Number(a.totalPrice) || 0), 0);
	const grandTotal = totalEventType - totalDiscount + totalShipping + totalAddOns;
	const prefix = "userData"

	const { mutateAsync: createOrder } = backOfficeServices.useMutationCreateOrder();
	const { mutateAsync: sendEmail } = backOfficeServices.useMutationSendEmail();

	useEffect(() => {
		scrollPageToTop();
		if (order?.orderNo) {
			navigate("/registrationPayment", { replace: true });
			return;
		}

		if (!order?.applicants?.length) {
			message.warning(t("back.reg.payment.orderNotFound"));
			navigate("/", { replace: true });
			return;
		}

		setApplicants(order.applicants || []);
		setAddOns(order.addOns || []);

		let conditions = [];
		if (order.eventConditions && Array.isArray(order.eventConditions)) {
			conditions = order.eventConditions.map((c, i) => ({
				description: c.description,
				detail: c.detail,
				value: `eventCondition-${i}`,
			}));
		}
		setCheckboxOptions(conditions);
	}, [order?.orderNo, order?.applicants?.length]);

	const handleCheckboxChange = values => setCheckedValues(values);

	const processOrder = async () => {
		if (isSubmitting) return;

		if (order?.orderNo) {
			navigate("/registrationPayment", { replace: true });
			return;
		}

		if (!order?.applicants?.length) {
			message.warning(t("back.reg.payment.orderNotFound"));
			navigate("/", { replace: true });
			return;
		}

		setIsSubmitting(true);
		try {
			const email = order?.applicants?.[0]?.email;
			if (!email) {
				message.error("ไม่พบอีเมลสำหรับส่งยืนยัน / No email found for confirmation");
				return;
			}

			const totalEventTypePrice = order.applicants.reduce((sum, applicant) => sum + (applicant.price || 0), 0);
			const totalShippingFee = totalShipping || 0;
			const totalAddOnPrice = totalAddOns || 0;
			const finalTotalPrice = (totalEventTypePrice + totalShippingFee + totalAddOnPrice) - totalDiscount;

			const { ref2, ref3 } = generatePaymentReferences();

			const paymentDueDatetime = addHoursToNow(72);
			const orderDetails = await Promise.all(order.applicants.map(async applicant => {
				const pictureValue = applicant.pictureUrl;
				const fileList = Array.isArray(pictureValue) ? pictureValue : [];
				const oldKey =
					typeof pictureValue === "string"
						? pictureValue
						: (fileList?.[0]?.name ?? null);

				// A string is an already-stored key (the runner's profile photo when
				// registering themself, or a saved runner's photo): keep it as is.
				// getImageFileToUpload returns null for an empty fileList, which
				// dropped that photo and made "photo required" events reject the order.
				const pictureUrl = typeof pictureValue === "string" && pictureValue
					? pictureValue
					: await getImageFileToUpload({
						fileList,
						prefix,
						oldKey,
					});

				return {
					isSelf: applicant.type === "self",
					firstName: applicant.firstName,
					lastName: applicant.lastName,
					firstNameEn: applicant.firstNameEn,
					lastNameEn: applicant.lastNameEn,
					gender: applicant.gender,
					birthDate: toStartOfDayISO(applicant.birthDate),
					email: applicant.email,
					phone: applicant.phone,
					phoneCountryCode: applicant.phoneCountryCode || null,
					nationality: applicant.nationality,
					idNo: applicant.idNo,
					healthIssues: applicant.healthIssues,
					bloodType: applicant.bloodType,
					emergencyContact: applicant.emergencyContact,
					emergencyRelation: applicant.emergencyRelation,
					emergencyPhone: applicant.emergencyPhone,
					emergencyPhoneCountryCode: applicant.emergencyPhoneCountryCode || null,
					teamClub: applicant.teamClub,
					teamGroup: applicant.teamGroup || null,
					// finisher / special shirts; the race shirt is shirtTypeId / shirtSizeId
					shirts: extraShirtList(applicant),
					deliveryMethod: applicant.deliveryMethod || "pickup",
					couponUsed: applicant.couponUsed,
					price: applicant.price,
					discountShirt: applicant.discountNoShirt,
					couponDiscount: applicant.couponDiscount,
					shippingFee: applicant.deliveryMethod === "post" ? applicant.shippingFee : 0,
					netPrice: (applicant.price || 0) - (applicant.discountNoShirt || 0) + (applicant.deliveryMethod === "post" ? applicant.shippingFee : 0),
					prefixPath: pictureUrl ? prefix : null,
					address: applicant.address,
					province: applicant.province,
					amphoe: applicant.amphoe,
					district: applicant.district,
					zipcode: applicant.zipcode,
					shippingAddress: applicant.shippingAddress,
					shippingProvince: applicant.shippingProvince,
					shippingAmphoe: applicant.shippingAmphoe,
					shippingDistrict: applicant.shippingDistrict,
					shippingZipcode: applicant.shippingZipcode,
					rules: applicant.rules,
					receiveShirt: applicant.noShirt === false,
					eventTypeId: applicant.eventTypeId,
					shirtTypeId: applicant.shirtTypeId,
					shirtSizeId: applicant.shirtSizeId,
					pricingId: applicant.pricingId,
					selectionAnswers: applicant.selectionAnswers,
					pictureUrl
				}
			}))

			const orderData = {
				paymentMethod: "",
				paymentDueDatetime: paymentDueDatetime,
				refno2: ref2,
				refno3: ref3,
				unitPrice: totalEventTypePrice,
				shippingFee: totalShippingFee,
				addOnTotal: totalAddOnPrice,
				totalPrice: finalTotalPrice,
				eventId: order.eventId,
				pdpaConsent: order.pdpaConsent ?? null,
				qty: orderDetails.length,
				discountShirt: totalDiscount,
				orderDetails,
				// Prices are re-derived server-side from the organizer's config;
				// applicantIndex lines a per-runner add-on up with its orderDetail.
				addOns: (order.addOns || []).map(a => ({
					addOnId: a.addOnId,
					applicantIndex: a.applicantIndex ?? null,
					qty: a.qty,
					note: a.note,
				}))
			};

			const res = await createOrder(orderData);

			if (res.status !== 200) {
				showCreateOrderError(res.data);
				return;
			}

			const data = res.data || {}
			const orderNo = data.orderNo;
			const paymentToken = data.paymentToken;
			const paymentStatus = data.paymentStatus;

			let newParsedData = { ...order, orderId: data.id, orderNo, paymentToken, paymentDueDatetime, paymentStatus, eventData: eventData || order.eventData };
			dispatch(SET_ORDER(newParsedData))
			// Funnel step 3: the order exists (unpaid). Custom event: GA has no standard one.
			track("order_created", {
				transaction_id: orderNo,
				value: grandTotal,
				items: orderItems(eventData?.name || order?.eventData?.name, applicants, addOns),
			});
			// The order exists now, so the saved registration-form draft is no longer needed.
			clearDrafts(order?.eventId);
			const today = new Date();
			const dateRegister = convertDateToThaiFormatWithTime(today);
			const storedDataMail = newParsedData;

			const eventName = storedDataMail?.applicants?.[0]?.eventName || t("general.unknown");

			const paymentLink = `${globalThis.location.protocol}//${globalThis.location.host}/registrationLink?token=${paymentToken}`;
			const url = await getPublicUrl({ key: eventData?.pictureUrl, prefix: eventData?.prefixPath, isPublic: true });

			const emailData = {
				to: email,
				subject: `ชำระเงินการสมัครเข้าร่วมกิจกรรม${eventName}`,
				templateName: "registration-confirm",
				orderId: data.id,
				variables: {
					eventName,
					orderNo,
					dateRegister,
					grandTotal,
					paymentLink,
					coverImg: url,
					addOns: (storedDataMail.addOns || []).map(a => ({
						name: a.name,
						qty: a.qty,
						applicantName: a.applicantIndex != null
							? `${storedDataMail.applicants[a.applicantIndex]?.firstName || ""} ${storedDataMail.applicants[a.applicantIndex]?.lastName || ""}`.trim()
							: null,
						note: a.note || null,
						totalPrice: Number(a.totalPrice) || 0,
					})),
					addOnTotal: totalAddOns,
					applicants: storedDataMail.applicants.map(app => ({
						firstName: app.firstName,
						lastName: app.lastName,
						eventTypeName: app.eventTypeName,
						ageGroupName: app.ageGroupName || "-",
						teamClub: app.teamClub,
						noShirt: app.noShirt,
						shirtTypeName: app.shirtTypeName,
						shirtSizeName: app.shirtSizeName || "-",
						deliveryMethod: app.deliveryMethod,
						price: Number(app.price) || 0,
						discountNoShirt: Number(app.discountNoShirt) || 0,
						shippingFee: app.deliveryMethod === 'post' ? app.shippingFee : 0
					}))
				}
			};

			try {
				await sendEmail(emailData);
				message.success("สร้างคำสั่งซื้อสำเร็จ! กำลังไปหน้าชำระเงิน... / Order created! Redirecting to payment...");
			} catch (err) {
				console.error("ส่งอีเมลล้มเหลว:", err);
				message.error("สร้างคำสั่งซื้อสำเร็จ แต่ไม่สามารถส่งอีเมลได้ / Order created, but the confirmation email could not be sent");
			}
			setTimeout(() => {
				navigate("/registrationPayment", { replace: true });
			}, 1000);
		} catch (error) {
			console.error("Create order failed:", error);

			if (error?.response?.status === 503) {
				AlertWarning({
					title: t('back.reg.error.systemBusyTitle'),
					text: t('back.reg.error.systemBusy')
				});
				return;
			}

			// axios rejects every non-2xx, so the backend's reason (sold out, price
			// phase closed, missing required field, team size…) arrives here.
			showCreateOrderError(error?.response?.data);
		} finally {
			setIsSubmitting(false);
		}
	};

	/**
	 * Quota/pricing rejections come back as Response<QuotaValidationError>
	 * ({ data: { errorCode, … }, message }); business-rule rejections as
	 * ErrorDetails ({ message }). Show the backend's Thai reason when there is one.
	 */
	const showCreateOrderError = (body) => {
		const detail = body?.data && typeof body.data === 'object' ? body.data : body;
		const errorCode = detail?.errorCode;
		const backToForm = () => navigate(`/registrationInfo/${order?.eventId}`);

		if (errorCode === 'QUOTA_EXCEEDED') {
			AlertError({
				title: t('back.reg.error.quotaExceededTitle'),
				text: t('back.reg.error.quotaExceeded', {
					name: detail?.pricingName || detail?.eventTypeName || t('general.unknown'),
					available: detail?.availableQuota || 0
				}),
				onOk: backToForm
			});
			return;
		}

		if (errorCode === 'PRICING_EXPIRED') {
			AlertWarning({
				title: t('back.reg.error.pricingExpiredTitle'),
				text: t('back.reg.error.pricingExpired', {
					name: detail?.pricingName || t('general.unknown')
				}),
				onOk: backToForm
			});
			return;
		}

		const reason = detail?.message || body?.message;
		AlertError({
			title: t('back.reg.error.createOrderFailedTitle'),
			text: reason || t('back.reg.error.createOrderFailed'),
			...(errorCode?.startsWith('ADDON_') ? { onOk: backToForm } : {})
		});
	};

	const generatePaymentReferences = () => {
		const now = new Date();
		const ref2 = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;

		const ref3 = "SCB";

		return { ref2, ref3 };
	};

	const convertDateToThaiFormatWithTime = (inputDate) => {
		if (!inputDate) {
			console.error(" Error: inputDate is undefined or null");
			return "Invalid Date";
		}

		let date;

		if (Array.isArray(inputDate) && inputDate.length >= 3) {
			date = new Date(inputDate[0], inputDate[1] - 1, inputDate[2], inputDate[3] || 0, inputDate[4] || 0);
		} else if (inputDate instanceof Date) {
			date = inputDate;
		} else {
			date = new Date(inputDate);
		}

		if (isNaN(date.getTime())) {
			console.error(" Error: inputDate is not a valid Date");
			return "Invalid Date";
		}

		const thaiMonths = [
			"มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
			"กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
		];

		const day = date.getDate();
		const month = thaiMonths[date.getMonth()];
		const year = date.getFullYear() + 543;
		const hours = date.getHours().toString().padStart(2, '0');
		const minutes = date.getMinutes().toString().padStart(2, '0');

		return `${day} ${month} ${year} ${hours}:${minutes}`;
	};

	const formatAddress = (addr, district, amphoe, province, zipcode, t) =>
		`${addr || "-"} ${t("back.reg.common.subdistrictPrefix")}${district || "-"} ` +
		`${t("back.reg.common.districtPrefix")}${amphoe || "-"} ` +
		`${t("back.reg.common.provincePrefix")}${province || "-"} ${zipcode || ""}`;

	return (
		<FrontLayout fullWidth>
			<div className="bg-[#f7fafc] pb-6">
				<div className="max-w-screen-md lg:max-w-screen-lg mx-auto px-4 py-6">
					{/* event header */}
					<div className="mb-6 border-l-4 border-[#fe9400] pl-4">
						<h2 className="text-2xl font-bold text-[#181c1e] mb-1">
							{eventData?.name || applicants[0]?.eventName || t("front.reg.review")}
						</h2>
						<p className="text-sm font-bold text-[#3f4850] flex items-center gap-2">
							📋 {t("front.reg.review")}
						</p>
					</div>

					<div className="grid gap-6 lg:grid-cols-3 items-start">
						{/* ---- left: applicant review cards ---- */}
						<div className="lg:col-span-2 min-w-0 space-y-4">{/* min-w-0: a long name must truncate, not widen the column past a phone screen */}
							{applicants.map((applicant, idx) => {
								const price = Number(applicant.price || 0);
								const discount = Number(applicant.discountNoShirt || 0);
								return (
									<div key={idx} className="space-y-3">
										{/* dark name card */}
										<div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#0b1b2b] to-[#1f2d3d] px-4 py-3.5 text-white shadow-md">
											<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-lg">
												<UserOutlined />
											</span>
											<div className="min-w-0 flex-1">
												<span className="inline-block rounded-md bg-[#fe9400] px-2 py-0.5 text-[11px] font-bold text-white">
													{t("back.reg.reviewCard.applicantBadge", { n: idx + 1, total: applicants.length })}
												</span>
												<div className="mt-1 truncate text-[16px] font-bold">{applicant.firstName} {applicant.lastName}</div>
											</div>
											<SafetyCertificateOutlined className="shrink-0 text-xl text-emerald-400" />
										</div>

										<DetailSection icon={<IdcardOutlined />} title={t("back.reg.common.applicantInfo")}>
											<DetailRow label={t("back.reg.form.firstName")}>{applicant.firstName} {applicant.lastName}</DetailRow>
											<DetailRow label={t("back.reg.form.birthDate")}>{dayjs(applicant.birthDate).format(SYS_DATE_FORMAT)}</DetailRow>
											<DetailRow label={t("back.reg.form.email")}>
												<span className="font-medium text-[#e8590c] underline underline-offset-2">{breakableEmail(applicant.email)}</span>
											</DetailRow>
											{applicant.phone ? <DetailRow label={t("back.reg.form.phone")}>{formatPhone(applicant.phoneCountryCode, applicant.phone)}</DetailRow> : null}
										</DetailSection>

										<DetailSection icon={<TrophyOutlined />} title={t("back.reg.common.eventType")}>
											<div className="py-2">
												<div className="rounded-xl border border-[#fde7c7] bg-[#fff8ec] px-3 py-2.5">
													<div className="flex items-start justify-between gap-2">
														<span className="text-[12px] text-[#b26a00]">{t("back.reg.common.type")}</span>
														{applicant.paymentName ? (
															<span className="shrink-0 rounded-full bg-[#fe9400] px-2 py-0.5 text-[11px] font-bold text-white">{applicant.paymentName}</span>
														) : null}
													</div>
													<div className="mt-0.5 font-bold text-[#181c1e]">
														{applicant.eventTypeName}
														{!applicant.paymentName ? <span className="font-normal text-[#3f4850]"> ({t("back.reg.common.normalPrice")})</span> : null}
													</div>
												</div>
											</div>
											{applicant.teamGroup ? <DetailRow label={t("back.reg.common.team")}>{t("back.reg.common.teamNo", { no: applicant.teamGroup })} ({applicant.teamIndex}/{applicant.teamSize})</DetailRow> : null}
											{applicant.teamClub?.trim() ? <DetailRow label={t("back.reg.form.teamClub")}>{applicant.teamClub}</DetailRow> : null}
											<DetailRow label={t("back.reg.form.ageGroup")}>
												<span className="inline-block rounded-md bg-[#f1f4f6] px-2 py-0.5 text-[13px] font-medium text-[#3f4850]">
													{applicant.ageGroupName || t("back.reg.form.noCompetitiveAgeGroup")}
												</span>
											</DetailRow>

											<div className="flex items-center gap-1.5 pt-3 pb-1 text-[12px] font-semibold text-[#6b7680]">
												<SkinOutlined /> {t("back.reg.reviewCard.shirtDetails")}
											</div>
											{applicant.noShirt ? (
												<DetailRow label={t("back.reg.payment.shirt")}>
													{t("back.reg.payment.noReceive")}
													{(price > 0 && discount > 0) ? (
														<span className="font-normal text-[#3f4850]"> ({t("back.reg.common.discount")} {discount.toLocaleString()} {t("general.unitBaht")})</span>
													) : null}
												</DetailRow>
											) : (
												<>
													<DetailRow label={t("back.reg.payment.shirtType")}>{applicant.shirtTypeName}</DetailRow>
													<DetailRow label={t("back.reg.payment.shirtSize")}>
														{applicant.shirtSizeName}
														{(applicant.shirtSizeChestSize || applicant.shirtSizeLength)
															? ` (${t("back.reg.payment.chestSize")} : ${applicant.shirtSizeChestSize || "-"} ${t("back.reg.payment.lengthSize")} : ${applicant.shirtSizeLength || "-"})`
															: ""}
													</DetailRow>
												</>
											)}
											{/* Finisher / special shirts: style and size on their own rows, like the race shirt. */}
											{extraShirtList(applicant).map((sh) => (
												<Fragment key={sh.category}>
													<DetailRow label={t(`back.event.participant.form.extraShirtType.${sh.category}`)}>{sh.shirtTypeName}</DetailRow>
													<DetailRow label={t(`back.event.participant.form.extraShirtSize.${sh.category}`)}>{sh.shirtSizeName}</DetailRow>
												</Fragment>
											))}
										</DetailSection>

										<DetailSection icon={<CarOutlined />} title={t("back.reg.payment.shipping")}>
											<div className="py-2">
												<div className="flex items-start gap-3 rounded-xl border border-[#e5e9eb] bg-[#f7f9fa] p-3">
													<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#fff1e6] text-[#e8590c]">
														{applicant.deliveryMethod === 'post' ? <CarOutlined /> : <ShopOutlined />}
													</span>
													<div className="min-w-0 text-sm">
														<div className="text-[12px] text-[#6b7680]">{t("back.reg.payment.receiveMethod")}:</div>
														<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
															<span className="font-bold text-[#181c1e]">
																{applicant.deliveryMethod === 'post' ? t("back.reg.payment.post") : t("back.reg.payment.pickup")}
															</span>
															{/* Shipping is charged once per order (kept on the first runner), so every
															    posted runner's card shows the order's fee, or "free" when there is none. */}
															{applicant.deliveryMethod === 'post' && totalShipping > 0 ? (
																<span className="rounded-full bg-[#e6f0f7] px-2 py-0.5 text-[11px] font-semibold text-[#006193]">
																	{t("back.reg.reviewCard.shippingFee", { fee: Number(totalShipping).toLocaleString() })}
																</span>
															) : (
																<span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-600">
																	{t("back.reg.reviewCard.freeShipping")}
																</span>
															)}
														</div>
														<p className="mt-1 mb-0 text-[12px] leading-relaxed text-[#6b7680]">
															{applicant.deliveryMethod === 'post'
																? (applicant.shippingAddress || applicant.shippingDistrict || applicant.shippingAmphoe || applicant.shippingProvince || applicant.shippingZipcode)
																	? <>{t("back.reg.reviewCard.postNote")} <span className="font-medium text-[#3f4850]">{formatAddress(applicant.shippingAddress, applicant.shippingDistrict, applicant.shippingAmphoe, applicant.shippingProvince, applicant.shippingZipcode, t)}</span></>
																	: null
																: t("back.reg.reviewCard.pickupNote")}
														</p>
													</div>
												</div>
											</div>
										</DetailSection>
									</div>
								);
							})}

							{addOns.length > 0 ? (
								<div className="bg-white border border-[#bfc7d2] rounded-xl overflow-hidden shadow-sm">
									<div className="flex items-center justify-between gap-2 px-5 py-3 bg-[#f1f4f6] border-b border-[#e5e9eb]">
										<span className="font-bold text-[#181c1e]">🎁 {t("back.reg.addOn.title")}</span>
										<span className="text-[#006193] font-bold whitespace-nowrap">
											{totalAddOns.toLocaleString()} {t("general.unitBaht")}
										</span>
									</div>
									<div className="p-5 space-y-3">
										{addOns.map((a, i) => {
											const owner = a.applicantIndex != null ? applicants[a.applicantIndex] : null;
											return (
												<div key={i} className="flex justify-between gap-3 text-sm border-b border-[#e5e9eb] last:border-0 pb-3 last:pb-0">
													<div className="min-w-0">
														<div className="font-bold text-[#181c1e]">{a.name}</div>
														{owner ? (
															<div className="text-[#3f4850]">
																{t("back.reg.common.applicantInfo")}: {owner.firstName} {owner.lastName}
															</div>
														) : (
															<div className="text-[#3f4850]">
																{t("back.reg.addOn.qty")}: {a.qty}
															</div>
														)}
														{a.note ? <div className="text-[#3f4850] break-words">📝 {a.note}</div> : null}
													</div>
													<div className="text-[#006193] font-bold whitespace-nowrap">
														{(Number(a.totalPrice) || 0).toLocaleString()} {t("general.unitBaht")}
													</div>
												</div>
											);
										})}
									</div>
								</div>
							) : null}
						</div>

						{/* ---- right: order summary + confirm ---- */}
						<aside className="lg:col-span-1">
							<div className="lg:sticky lg:top-6 space-y-4">
								<div className="bg-white border border-[#bfc7d2] rounded-xl shadow-sm p-5">
									<h3 className="font-bold text-[#181c1e] mb-4">{t("back.reg.payment.grandTotal")}</h3>
									<div className="space-y-2 text-sm">
										<div className="flex justify-between"><span className="text-[#3f4850]">{t("back.reg.payment.totalApplicants")}</span><span className="font-bold">{applicants.length} {t(applicants.length > 1 ? "back.reg.common.persons" : "back.reg.common.person")}</span></div>
										<div className="flex justify-between"><span className="text-[#3f4850]">{t("back.reg.payment.totalFee")}</span><span className="font-bold">{totalEventType.toLocaleString()} {t("general.unitBaht")}</span></div>
										{totalDiscount > 0 ? <div className="flex justify-between"><span className="text-[#3f4850]">{t("back.reg.payment.discountNoShirt")}</span><span className="font-bold text-[#ba1a1a]">-{totalDiscount.toLocaleString()} {t("general.unitBaht")}</span></div> : null}
										<div className="flex justify-between"><span className="text-[#3f4850]">{t("back.reg.payment.totalShippingFee")}</span><span className="font-bold">{totalShipping.toLocaleString()} {t("general.unitBaht")}</span></div>
										{totalAddOns > 0 ? <div className="flex justify-between"><span className="text-[#3f4850]">{t("back.reg.addOn.title")}</span><span className="font-bold">{totalAddOns.toLocaleString()} {t("general.unitBaht")}</span></div> : null}
									</div>
									<div className="border-t border-[#e5e9eb] mt-3 pt-3 flex justify-between items-center">
										<span className="font-bold text-[#181c1e]">{t("back.reg.payment.grandTotal")}</span>
										<span className="text-2xl font-bold text-[#006193]">{grandTotal.toLocaleString()} {t("general.unitBaht")}</span>
									</div>
								</div>

								{order?.eventConditions?.length > 0 ? (
									<div className="bg-white border border-[#bfc7d2] rounded-xl shadow-sm p-5">
										<div className="font-bold text-[#181c1e] mb-3">{t("back.reg.payment.checkBeforePay")}</div>
										<ConditionChecklist conditions={checkboxOptions} value={checkedValues} onChange={handleCheckboxChange} />
									</div>
								) : null}

								<div className="flex gap-3">
									{!order?.orderNo ? (
										<button type="button"
											onClick={() => navigate(`/registrationInfo/${order?.eventId}`, { state: { resume: true } })}
											className="flex-1 bg-white border border-[#bfc7d2] text-[#3f4850] font-bold py-3.5 rounded-xl hover:border-[#006193] transition-all">
											{t("general.back")}
										</button>
									) : null}
									<button type="button" onClick={processOrder}
										disabled={isSubmitting || (order?.eventConditions?.length > 0 ? checkedValues.length !== checkboxOptions.length : false)}
										className="flex-1 bg-[#fe9400] text-[#633700] font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed">
										{isSubmitting ? <LoadingOutlined /> : null}
										{t("general.next")}
									</button>
								</div>
							</div>
						</aside>
					</div>
				</div>
			</div>
		</FrontLayout>
	);
};

export default RegistrationDetail;
