import React, { useEffect } from "react";
import { AlertClosed, AlertSuccessLogin, AlertError, AlertLoading } from "components/alert";
import masterService from "services/master.services";
import { useNavigate } from "react-router-dom";
import { errorToMessage } from "hooks/functions/errorToMessage";
import { useQueryClient } from "@tanstack/react-query";

const FacebookLogin = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const appId = import.meta.env.VITE_AUTH_FACEBOOK_ID;

  const { mutate: postFacebookLogin } = masterService.useMutationLoginSocial(
    (res) => {
      AlertClosed();
      if (res?.success) {
        qc.invalidateQueries({ queryKey: ["me"] });
        AlertSuccessLogin({});
        navigate("/");
      } else if (res?.message === "Redirecting to register.") {
        const socialEmail = res?.data?.email || "";
        sessionStorage.setItem("socialEmail", socialEmail);
        sessionStorage.setItem("fromSocialLogin", "true");
        navigate("/register");
      } else {
        AlertError({ text: `LOGIN : ${res?.message || "Login failed"}` });
      }
    },
    (err) => {
      AlertClosed();
      AlertError({ text: errorToMessage(err?.response?.data?.message || err?.message) });
    }
  );

  useEffect(() => {
    if (!appId) return;

    if (!document.getElementById("facebook-jssdk")) {
      const script = document.createElement("script");
      script.id = "facebook-jssdk";
      script.src = "https://connect.facebook.net/en_US/sdk.js";
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }

    globalThis.fbAsyncInit = function () {
      if (!globalThis.FB) return;
      globalThis.FB.init({
        appId,
        cookie: true,
        xfbml: true,
        version: "v22.0",
      });
    };

    return () => { };
  }, [appId]);

  const handleLogin = () => {
    if (!globalThis.FB) {
      AlertError({ text: "Facebook SDK not loaded yet. Please try again." });
      return;
    }

    AlertLoading({ text: "Logging in with Facebook..." });

    globalThis.FB.login(
      (res) => {
        if (res?.authResponse?.accessToken) {
          const accessToken = res.authResponse.accessToken;
          postFacebookLogin({ payload: { type: "facebook", token: accessToken } });
        } else {
          AlertClosed();
          AlertError({ text: "Facebook login was cancelled or failed." });
        }
      },
      { scope: "email" }
    );
  };

  return (
    <div style={{ textAlign: "center" }}>
      <button
        type="button"
        className="auth-social-btn"
        onClick={handleLogin}
        disabled={!appId}
        title={!appId ? "Facebook App ID not configured" : undefined}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#1877F2" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
        <span>Login with Facebook</span>
      </button>
    </div>
  );
};

export default FacebookLogin;
