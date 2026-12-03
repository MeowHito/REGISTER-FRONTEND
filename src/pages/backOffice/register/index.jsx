import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button, Checkbox, Input } from "antd";
import CommonForm from "components/commonForm";
import {
  AlertWarning,
  AlertError,
  AlertSuccess,
  AlertLoading,
} from "components/alert";
import Swal from "sweetalert2";
import { LockOutlined, MailOutlined } from "@ant-design/icons";
import { MdDirectionsRun, MdOutlineEventAvailable } from "react-icons/md";
import masterService from "services/master.services";
import AuthLayout, { AuthHeading, AuthSwitchLink } from "components/authLayout";
import { useQueryClient } from "@tanstack/react-query";

function Register({ organizerMode = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form] = CommonForm.useForm();
  const [role, setRole] = useState(organizerMode ? "organizer" : "guest");
  const [fromSocialLogin, setFromSocialLogin] = useState(false);
  const [socialEmail, setSocialEmail] = useState("");

  useEffect(() => {
    const storedData = sessionStorage.getItem("registerData");
    const storedEmail = sessionStorage.getItem("socialEmail") || "";
    const storedFromSocialLogin =
      sessionStorage.getItem("fromSocialLogin") === "true";

    setFromSocialLogin(storedFromSocialLogin);
    setSocialEmail(storedEmail);

    // Coming back from the terms page (X or browser Back): keep the account type the
    // user had picked, even if the URL they return to says otherwise. One-shot.
    const storedRole = sessionStorage.getItem("registerRole");
    if (storedRole === "guest" || storedRole === "organizer") setRole(storedRole);
    sessionStorage.removeItem("registerRole");

    if (storedData) {
      const initialData = JSON.parse(storedData);
      form.setFieldsValue(initialData);
    } else if (storedFromSocialLogin) {
      form.setFieldsValue({ email: storedEmail });
    }
  }, [form]);

  const clearRegisterSession = () => {
    sessionStorage.removeItem("registerData");
    sessionStorage.removeItem("socialEmail");
    sessionStorage.removeItem("fromSocialLogin");
    sessionStorage.removeItem("registerRole");
    sessionStorage.removeItem("registerReturn");
  };

  const { mutate: postRegister, isFetching: isLoadingRegister } =
    masterService.useMutationRegister(
      (res) => {
        const { success, message } = res || {};
        if (success) {
          Swal.close();
          if (res?.data?.pendingApproval) {
            AlertSuccess({
              text: t("back.register.pendingApproval"),
              onOk: () => {
                clearRegisterSession();
                navigate("/organizer/login");
              },
            });
            return;
          }
          AlertSuccess({
            text: t("back.register.successful"),
            onOk: async () => {
              await qc.invalidateQueries({ queryKey: ["me"] });
              clearRegisterSession();
              navigate("/");
            },
          });
        } else {
          AlertError({ text: message || t("back.register.failed") });
        }
      },
      (err) => {
        AlertError({
          text: err?.response?.data?.message || t("back.register.failed"),
        });
      }
    );

  const { mutate: postSocialRegister, isFetching: isLoadingSocialRegister } =
    masterService.useMutationRegister(
      (res) => {
        const { success, message } = res || {};
        if (success) {
          Swal.close();
          if (res?.data?.pendingApproval) {
            AlertSuccess({
              text: t("back.register.pendingApproval"),
              onOk: () => {
                clearRegisterSession();
                navigate("/organizer/login");
              },
            });
            return;
          }
          AlertSuccess({
            text: t("back.register.successful"),
            onOk: async () => {
              await qc.invalidateQueries({ queryKey: ["me"] });
              clearRegisterSession();
              navigate("/");
            },
          });
        } else {
          AlertError({ text: message || t("back.register.failed") });
        }
      },
      (err) => {
        AlertError({
          text: err?.response?.data?.message || t("back.register.failed"),
        });
      }
    );

  useEffect(() => {
    if (isLoadingRegister || isLoadingSocialRegister) {
      AlertLoading({});
    } else {
      Swal.close();
    }
  }, [isLoadingRegister, isLoadingSocialRegister]);

  const onFinish = (values) => {
    if (fromSocialLogin) {
      const postData = {
        email: socialEmail,
        firstName: values.firstName,
        lastName: values.lastName,
        companyName: values.companyName,
        role,
        fromSocialLogin: true,
      };
      sessionStorage.setItem("registerData", JSON.stringify(postData));
      postSocialRegister({ values: postData });
    } else {
      if (values.password !== values.confirm_password) {
        AlertWarning({ text: t("back.register.warningMsg") });
        return;
      }
      const postData = { ...values, role, fromSocialLogin: false };
      sessionStorage.setItem("registerData", JSON.stringify(postData));
      postRegister({ values: postData });
    }
  };

  // Copy the half-filled form into sessionStorage before leaving for the terms page.
  const saveBeforeTerms = () => {
    sessionStorage.setItem("registerData", JSON.stringify(form.getFieldsValue()));
    sessionStorage.setItem("socialEmail", form.getFieldValue("email") || socialEmail || "");
    sessionStorage.setItem("fromSocialLogin", fromSocialLogin.toString());
    sessionStorage.setItem("registerRole", role);
    // The terms page's close button returns here (it used to always go to /register).
    sessionStorage.setItem("registerReturn", role === "organizer" ? "/organizer/register" : "/register");
  };

  const passwordRules = [
    { required: true, message: t("required.password") },
    { min: 8, message: t("validation.minPassword") },
    { pattern: /^(?=.*[a-zA-Z])(?=.*\d).+$/, message: t("validation.patternPassword") },
  ];
  const isOrganizer = role === "organizer";
  const loginPath = isOrganizer ? "/organizer/login" : "/login";

  return (
    <AuthLayout
      panel={isOrganizer ? "organizer" : "runner"}
      panelSide="right"
      wide
      onHome={clearRegisterSession}
      topRight={
        <AuthSwitchLink
          question={t("back.auth.hasAccount")}
          to={loginPath}
          label={t("back.register.login")}
          onClick={clearRegisterSession}
        />
      }
    >
      <div role="tablist" aria-label={t("back.auth.accountType")} className="auth-roles">
        <button
          type="button"
          role="tab"
          aria-selected={!isOrganizer}
          className="auth-role"
          onClick={() => setRole("guest")}
        >
          <MdDirectionsRun size={18} aria-hidden="true" />
          <span>{t("back.login.participant")}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isOrganizer}
          className="auth-role"
          onClick={() => setRole("organizer")}
        >
          <MdOutlineEventAvailable size={18} aria-hidden="true" />
          <span>{t("back.login.organizer")}</span>
        </button>
      </div>

      <AuthHeading
        title={t("back.register.register")}
        subtitle={isOrganizer ? t("back.auth.registerOrganizerSubtitle") : t("back.auth.registerRunnerSubtitle")}
      />

      {fromSocialLogin && socialEmail && (
        <div className="auth-note">{t("back.auth.socialRegisterNote", { email: socialEmail })}</div>
      )}

      <CommonForm
        form={form}
        initialValues={{
          email: fromSocialLogin ? socialEmail : "",
        }}
        name="register_form"
        layout="vertical"
        requiredMark={false}
        onFinish={onFinish}
        scrollToFirstError={{ behavior: "smooth", block: "center" }}
        autoComplete="off"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4">
          <CommonForm.Item
            name="firstName"
            label={t("back.register.firstName")}
            rules={[{ required: true, message: t("required.firstName") }]}
          >
            <Input size="large" placeholder={t("back.auth.firstNamePlaceholder")} autoComplete="given-name" />
          </CommonForm.Item>
          <CommonForm.Item
            name="lastName"
            label={t("back.register.lastName")}
            rules={[{ required: true, message: t("required.lastName") }]}
          >
            <Input size="large" placeholder={t("back.auth.lastNamePlaceholder")} autoComplete="family-name" />
          </CommonForm.Item>
        </div>

        {isOrganizer && (
          <CommonForm.Item
            name="companyName"
            label={t("back.register.companyName")}
            rules={[{ required: true, message: t("required.companyName") }]}
          >
            <Input size="large" placeholder={t("back.auth.companyPlaceholder")} autoComplete="organization" />
          </CommonForm.Item>
        )}

        {!fromSocialLogin && (
          <CommonForm.Item
            name="email"
            label={t("general.email")}
            rules={[
              { required: true, message: t("required.email") },
              { type: "email", message: t("validation.email") },
            ]}
          >
            <Input
              size="large"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              prefix={<MailOutlined />}
              placeholder={isOrganizer ? t("back.auth.organizerEmailPlaceholder") : t("back.auth.emailPlaceholder")}
            />
          </CommonForm.Item>
        )}

        {!fromSocialLogin && (
          <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4">
            <CommonForm.Item name="password" label={t("general.password")} rules={passwordRules}>
              <Input.Password
                size="large"
                prefix={<LockOutlined />}
                placeholder={t("back.auth.newPasswordPlaceholder")}
                autoComplete="new-password"
              />
            </CommonForm.Item>
            <CommonForm.Item name="confirm_password" label={t("general.confirmPassword")} rules={passwordRules}>
              <Input.Password
                size="large"
                prefix={<LockOutlined />}
                placeholder={t("back.auth.confirmPasswordPlaceholder")}
                autoComplete="new-password"
              />
            </CommonForm.Item>
          </div>
        )}

        <CommonForm.Item
          name="acceptTerms"
          valuePropName="checked"
          initialValue={false}
          rules={[
            // `required` lets an unticked box (false) through; check the value itself.
            {
              validator: (_, checked) =>
                checked ? Promise.resolve() : Promise.reject(new Error(t("required.agreement"))),
            },
          ]}
        >
          <Checkbox>
            {t("back.register.agree")}{" "}
            <Link to="/terms-of-use" className="auth-link auth-link--underline" onClick={saveBeforeTerms}>
              {t("back.register.termsOfUse")}
            </Link>
          </Checkbox>
        </CommonForm.Item>

        <Button
          type="primary"
          size="large"
          htmlType="submit"
          block
          loading={isLoadingRegister || isLoadingSocialRegister}
        >
          {t("back.register.register")} {isOrganizer ? t("back.login.organizer") : t("back.login.participant")}
        </Button>
      </CommonForm>

      <AuthSwitchLink
        question={t("back.register.existing")}
        to={loginPath}
        label={t("back.register.login")}
        onClick={clearRegisterSession}
      />
    </AuthLayout>
  );
}

export default Register;
