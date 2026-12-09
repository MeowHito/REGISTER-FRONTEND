import React, { useEffect, useRef, useState } from "react";
import { Button, Input } from "antd";
import { AlertSuccessLogin } from "components/alert";
import { useLocation, useNavigate } from "react-router-dom";
import masterService from "services/master.services";
import { useTranslation } from "react-i18next";
import { LockOutlined, MailOutlined, SnippetsOutlined } from "@ant-design/icons";
import { useQueryClient } from "@tanstack/react-query";
import AuthLayout, { AuthHeading, AuthSwitchLink } from "components/authLayout";
import CommonForm from "components/commonForm";

const RESEND_SECONDS = 60;

/** The 4 digits in whatever was copied: "1234", "1 2 3 4", or a whole line from the email. */
const findCode = (text = "") => {
  const digits = text.replace(/\D/g, "");
  if (digits.length === 4) return digits;
  const match = text.match(/(?:^|\D)(\d{4})(?!\d)/);
  return match ? match[1] : null;
};

/**
 * Forgot password, by a 4-digit code mailed to the user:
 * email -> code (type it or press "paste") -> new password -> logged in.
 * The login page also lands here, at the code step, for an account moved over from the old
 * system (it has no password yet): location.state = { email, firstPassword: true }.
 */
function Forgot() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const [form] = CommonForm.useForm();
  const [passwordForm] = CommonForm.useForm();
  const codeInput = useRef(null);

  const fromLogin = location.state?.email ? location.state : null;
  const [step, setStep] = useState(fromLogin ? "code" : "email");
  const [email, setEmail] = useState(fromLogin?.email || "");
  const [firstPassword] = useState(!!fromLogin?.firstPassword);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [cooldown, setCooldown] = useState(fromLogin ? RESEND_SECONDS : 0);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (step === "code") codeInput.current?.focus();
  }, [step]);

  const { mutate: postSendCode } = masterService.useMutationCheckEmail(
    () => {
      setIsLoading(false);
      setStep("code");
      setCooldown(RESEND_SECONDS);
    },
    () => {
      setIsLoading(false);
      setStep("code");
      setCooldown(RESEND_SECONDS);
    }
  );

  const { mutate: postVerify } = masterService.useMutationVerifyPasswordOtp(
    (res) => {
      setIsLoading(false);
      if (res?.success) {
        setCodeError("");
        setStep("password");
      } else {
        setCode("");
        setCodeError(res?.message || t("back.forgot.codeWrong"));
        codeInput.current?.focus();
      }
    },
    () => {
      setIsLoading(false);
      setCodeError(t("back.forgot.codeWrong"));
    }
  );

  const { mutate: postReset } = masterService.useMutationResetPasswordWithOtp(
    (res) => {
      setIsLoading(false);
      if (res?.success) {
        qc.invalidateQueries({ queryKey: ["me"] });
        AlertSuccessLogin({ title: t("back.reset.resetSuccess") });
        const returnUrl = sessionStorage.getItem("returnUrl") || "/";
        sessionStorage.removeItem("returnUrl");
        navigate(returnUrl);
      } else {
        // The code went bad in between (expired / used): go back for a new one.
        setStep("code");
        setCode("");
        setCodeError(res?.message || t("back.forgot.codeWrong"));
      }
    },
    () => {
      setIsLoading(false);
      setCodeError(t("back.forgot.codeWrong"));
      setStep("code");
    }
  );

  const sendCode = (to) => {
    setIsLoading(true);
    setCode("");
    setCodeError("");
    postSendCode({ values: { email: to } });
  };

  const submitCode = (value) => {
    setCode(value);
    setCodeError("");
    if (value.length === 4) {
      setIsLoading(true);
      postVerify({ email, otp: value });
    }
  };

  const pasteCode = async () => {
    try {
      const pasted = findCode(await navigator.clipboard.readText());
      if (pasted) {
        submitCode(pasted);
      } else {
        setCodeError(t("back.forgot.pasteNotFound"));
      }
    } catch {
      // No clipboard access (permission refused, old browser): let them paste into the box.
      setCodeError(t("back.forgot.pasteBlocked"));
      codeInput.current?.focus();
    }
  };

  const passwordRules = (requiredMessage) => [
    { required: true, message: requiredMessage },
    { min: 8, message: t("validation.minPassword") },
    { pattern: /^(?=.*[a-zA-Z])(?=.*\d).+$/, message: t("validation.patternPassword") },
  ];

  const titles = {
    email: [t("back.forgot.forgotPassword"), t("back.auth.forgotSubtitle")],
    code: [
      firstPassword ? t("back.forgot.setupTitle") : t("back.forgot.codeTitle"),
      firstPassword ? t("back.forgot.setupSubtitle") : t("back.forgot.codeSubtitle"),
    ],
    password: [
      firstPassword ? t("back.forgot.setupPasswordTitle") : t("back.reset.resetPassword"),
      t("back.auth.resetSubtitle"),
    ],
  };

  return (
    <AuthLayout>
      <AuthHeading title={titles[step][0]} subtitle={titles[step][1]} />

      {step === "email" && (
        <CommonForm
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={{ email }}
          onFinish={(values) => {
            const to = values.email.trim();
            setEmail(to);
            sendCode(to);
          }}
          autoComplete="off"
        >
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
              placeholder={t("back.auth.emailPlaceholder")}
            />
          </CommonForm.Item>
          <Button type="primary" size="large" htmlType="submit" block loading={isLoading}>
            {t("back.auth.sendLink")}
          </Button>
        </CommonForm>
      )}

      {step === "code" && (
        <div className="flex flex-col gap-4">
          <div className="auth-note">{t("back.forgot.codeSentTo", { email })}</div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="forgot-code" className="auth-label">{t("back.forgot.codeLabel")}</label>
            <Input
              id="forgot-code"
              ref={codeInput}
              size="large"
              value={code}
              maxLength={4}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              placeholder="• • • •"
              disabled={isLoading}
              status={codeError ? "error" : undefined}
              aria-invalid={!!codeError}
              style={{ textAlign: "center", fontSize: 30, fontWeight: 700, letterSpacing: "0.6em", paddingLeft: "0.6em" }}
              onChange={(e) => submitCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
              onPaste={(e) => {
                const pasted = findCode(e.clipboardData.getData("text"));
                if (pasted) {
                  e.preventDefault();
                  submitCode(pasted);
                }
              }}
            />
            {codeError && <div className="auth-error" role="alert">{codeError}</div>}
          </div>

          <Button type="primary" size="large" block icon={<SnippetsOutlined />} loading={isLoading} onClick={pasteCode}>
            {t("back.forgot.pasteCode")}
          </Button>

          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              className="auth-link"
              onClick={() => { setStep("email"); setCode(""); setCodeError(""); }}
            >
              {t("back.forgot.changeEmail")}
            </button>
            {cooldown > 0 ? (
              <span className="text-gray-500">{t("back.forgot.resendIn", { seconds: cooldown })}</span>
            ) : (
              <button type="button" className="auth-link" disabled={isLoading} onClick={() => sendCode(email)}>
                {t("back.forgot.resend")}
              </button>
            )}
          </div>
        </div>
      )}

      {step === "password" && (
        <CommonForm
          form={passwordForm}
          layout="vertical"
          requiredMark={false}
          autoComplete="off"
          onFinish={({ newPassword }) => {
            setIsLoading(true);
            postReset({ email, otp: code, npw: newPassword });
          }}
        >
          {/* Lets the browser's password manager save the new password under the right account. */}
          <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
          <CommonForm.Item name="newPassword" label={t("back.reset.newPassword")} rules={passwordRules(t("required.newPassword"))}>
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder={t("back.auth.newPasswordPlaceholder")}
              autoComplete="new-password"
              autoFocus
            />
          </CommonForm.Item>
          <CommonForm.Item
            name="confirmPassword"
            label={t("back.reset.confirmNewPassword")}
            dependencies={["newPassword"]}
            rules={[
              ...passwordRules(t("required.confirmPassword")),
              ({ getFieldValue }) => ({
                validator: (_, value) =>
                  !value || getFieldValue("newPassword") === value
                    ? Promise.resolve()
                    : Promise.reject(new Error(t("general.matchPassword"))),
              }),
            ]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder={t("back.auth.confirmPasswordPlaceholder")}
              autoComplete="new-password"
            />
          </CommonForm.Item>
          <Button type="primary" size="large" htmlType="submit" block loading={isLoading} className="mt-1">
            {t("back.forgot.saveAndLogin")}
          </Button>
        </CommonForm>
      )}

      <AuthSwitchLink question={t("back.auth.rememberPassword")} to="/login" label={t("back.forgot.login")} />
    </AuthLayout>
  );
}

export default Forgot;
