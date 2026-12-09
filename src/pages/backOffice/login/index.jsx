import { Button, Input } from "antd";
import { AlertSuccessLogin } from "components/alert";
import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import masterService from "services/master.services";
import { useTranslation } from "react-i18next";
import { LockOutlined, MailOutlined } from "@ant-design/icons";
import GoogleLogin from "./googleLogin";
import LineLogin from "./lineLogin";
import FacebookLogin from "./facebookLogin";
import "./LoginButton.css";
import AuthLayout, { AuthHeading, AuthSwitchLink } from "components/authLayout";
import { useQueryClient } from "@tanstack/react-query";

const preloadRegister = () => import("pages/backOffice/register");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Login({ organizerMode = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  const returnUrl = location.state?.from || sessionStorage.getItem('returnUrl') || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Per-field messages ("required") plus a form-level one (wrong email/password, network).
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  // An account moved over from the old system has no password: once its email is typed, the
  // password box gives way to a "set a password" button.
  const [needsPassword, setNeedsPassword] = useState(false);
  const latestEmail = useRef("");

  const { mutate: checkEmailStatus } = masterService.useMutationLoginEmailStatus();

  useEffect(() => {
    const value = email.trim();
    latestEmail.current = value;
    if (!EMAIL_RE.test(value)) {
      setNeedsPassword(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      checkEmailStatus(value, {
        // Only the answer for what is in the box now counts.
        onSuccess: (res) => latestEmail.current === value && setNeedsPassword(!!res?.data?.needsPassword),
        onError: () => latestEmail.current === value && setNeedsPassword(false),
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [email, checkEmailStatus]);

  const goToSetPassword = () => navigate("/forgot", { state: { email: email.trim(), firstPassword: true } });
  const { mutate: sendSetupCode } = masterService.useMutationSendPasswordSetupCode(
    () => { setIsLoading(false); goToSetPassword(); },
    () => { setIsLoading(false); goToSetPassword(); }
  );
  const handleSetPassword = () => {
    setIsLoading(true);
    sendSetupCode(email.trim());
  };

  const { mutate: postLogin } = masterService.useMutationLogin(
    (res) => {
      setIsLoading(false);
      if (res?.success) {
        setErrors({});
        qc.invalidateQueries({ queryKey: ["me"] });
        AlertSuccessLogin({});
        sessionStorage.removeItem('returnUrl');
        navigate(returnUrl);
      } else if (res?.data?.code === "PASSWORD_SETUP_SENT") {
        // Account moved over from the old system: it has no password yet, so the backend
        // mailed a 4-digit code instead of failing the login. Ask for it on the forgot page.
        setErrors({});
        navigate("/forgot", { state: { email: res.data.email, firstPassword: true } });
      } else {
        setErrors({ form: t("back.login.loginError") });
      }
    },
      (_err) => {
      setIsLoading(false);
      setErrors({ form: t("back.login.loginError") });
    }
  );

  const handleLogin = async () => {
    const missing = {};
    if (!email) missing.email = t("required.email");
    if (!password) missing.password = t("required.password");
    setErrors(missing);
    if (missing.email || missing.password) return;
    const values = { username: email, password };
    setIsLoading(true);
    postLogin({ values });
  };

  // Typing in a field clears its own message and the wrong-credentials one.
  const clearError = (field) =>
    setErrors((prev) => (prev[field] || prev.form ? { ...prev, [field]: undefined, form: undefined } : prev));

  const registerPath = organizerMode ? "/organizer/register" : "/register";

  return (
    <AuthLayout
      panel={organizerMode ? "organizer" : "runner"}
      preload={preloadRegister}
    >
      <AuthHeading
        title={organizerMode ? t("back.auth.organizerLoginTitle") : t("back.login.login")}
        subtitle={organizerMode ? t("back.auth.organizerLoginSubtitle") : t("back.auth.loginSubtitle")}
        subtitleOnPhone={false}
      />

      {/* A real form so "Go"/Enter on the phone keyboard logs in. */}
      <form
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => { e.preventDefault(); if (needsPassword) handleSetPassword(); else handleLogin(); }}
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="login-email" className="auth-label">{t("general.email")}</label>
          <Input
            id="login-email"
            size="large"
            prefix={<MailOutlined />}
            placeholder={t("back.auth.emailPlaceholder")}
            value={email}
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            status={errors.email || errors.form ? "error" : undefined}
            aria-invalid={!!(errors.email || errors.form)}
            onChange={(e) => { setEmail(e.target.value); clearError("email"); }}
          />
          {errors.email && <div className="auth-error" role="alert">{errors.email}</div>}
        </div>

        {needsPassword ? (
          <>
            <div className="auth-note" role="status">{t("back.login.firstPasswordNote")}</div>
            <Button type="primary" size="large" htmlType="submit" block loading={isLoading} className="mt-1">
              {t("back.login.setPasswordButton")}
            </Button>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="auth-label">{t("general.password")}</label>
                <Link to="/forgot" className="auth-link text-[15px]">{t("back.login.forgot")}</Link>
              </div>
              <Input.Password
                id="login-password"
                size="large"
                prefix={<LockOutlined />}
                placeholder={t("back.auth.passwordPlaceholder")}
                value={password}
                autoComplete="current-password"
                status={errors.password || errors.form ? "error" : undefined}
                aria-invalid={!!(errors.password || errors.form)}
                onChange={(e) => { setPassword(e.target.value); clearError("password"); }}
              />
              {errors.password && <div className="auth-error" role="alert">{errors.password}</div>}
              {errors.form && <div className="auth-error" role="alert">{errors.form}</div>}
            </div>

            <Button type="primary" size="large" htmlType="submit" block loading={isLoading} className="mt-1">
              {t("back.login.login")}
            </Button>
          </>
        )}
      </form>

      <div className="auth-divider">{t("back.auth.orLoginWith")}</div>

      <div className="flex flex-col gap-3">
        <GoogleLogin />
        <LineLogin />
        <FacebookLogin />
      </div>

      <AuthSwitchLink
        question={organizerMode ? t("back.login.noOrganizerAccount") : t("back.login.noAccount")}
        to={registerPath}
        label={t("back.login.register")}
        swap
      />
    </AuthLayout>
  );
}

export default Login;
