import React, { useEffect, useState } from "react";
import liff from "@line/liff";
import masterService from "services/master.services";
import { useNavigate } from "react-router-dom";
import { AlertSuccessLogin, AlertClosed, AlertError, AlertLoading } from "components/alert";
import { useQueryClient } from "@tanstack/react-query";

const LineLogin = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [liffReady, setLiffReady] = useState(false);
  const liffId = import.meta.env.VITE_AUTH_LINE_LIFF;

  const { mutate: postLineLogin } = masterService.useMutationLoginSocial(
    (res) => {
      AlertClosed();
      if (res?.success) {
        qc.invalidateQueries({ queryKey: ["me"] });
        handleProviderLogout();
        AlertSuccessLogin({});
        navigate("/");
      } else if (res?.message === "Redirecting to register.") {
        handleProviderLogout();
        const socialEmail = res?.data?.email || "";
        sessionStorage.setItem("socialEmail", socialEmail);
        sessionStorage.setItem("fromSocialLogin", "true");
        navigate("/register");
      } else {
        AlertError({ text: res?.message || "ไม่สามารถเข้าสู่ระบบด้วย LINE ได้ กรุณาลองใหม่อีกครั้ง" });
      }
    },
    (err) => {
      AlertClosed();
      AlertError({ text: err?.response?.data?.message || "ไม่สามารถเข้าสู่ระบบด้วย LINE ได้ กรุณาลองใหม่อีกครั้ง" });
    }
  );

  useEffect(() => {
    const initLiff = async () => {
      try {
        if (!liffId) {
          AlertError({ text: "LINE LIFF ID is not configured." });
          return;
        }
        await liff.init({ liffId });
        setLiffReady(true);

        if (liff.isLoggedIn()) {
          const idToken = liff.getIDToken();
          if (idToken) {
            AlertLoading({ text: "Signing in with LINE..." });
            postLineLogin({ payload: { type: "line", token: idToken } });
          }
        }
      } catch (err) {
        console.error("LIFF initialization failed:", err);
        AlertError({ text: "Failed to initialize LINE login." });
      }
    };
    initLiff();
  }, [liffId, postLineLogin]);

  const handleLogin = async () => {
    try {
      if (!liffReady) {
        AlertError({ text: "LINE SDK not ready. Please try again." });
        return;
      }

      if (!liff.isLoggedIn()) {
        liff.login({ redirectUri: globalThis.location.href });
        return;
      }

      const idToken = liff.getIDToken();
      if (!idToken) {
        AlertError({ text: "Unable to get LINE ID token." });
        return;
      }

      AlertLoading({ text: "Signing in with LINE..." });
      postLineLogin({ payload: { type: "line", token: idToken } });
    } catch (err) {
      console.error("LINE login failed:", err);
      AlertError({ text: "LINE login failed. Please try again." });
    }
  };

  const handleProviderLogout = () => {
    if (liffReady && liff.isLoggedIn()) liff.logout();
  };

  return (
    <div>
      <button type="button" className="auth-social-btn" onClick={handleLogin} disabled={!liffReady}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#06C755" d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
        </svg>
        <span>Login with LINE</span>
      </button>
    </div>
  );
};

export default LineLogin;
