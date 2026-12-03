import React, { useState } from "react";
import { Button, Input } from "antd";
import { AlertSuccess } from "components/alert";
import { useNavigate } from "react-router-dom";
import masterService from "services/master.services";
import { useTranslation } from "react-i18next";
import { MailOutlined } from "@ant-design/icons";
import AuthLayout, { AuthHeading, AuthSwitchLink } from "components/authLayout";
import CommonForm from "components/commonForm";

function Forgot() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form] = CommonForm.useForm();
  const [isLoading, setIsLoading] = useState(false);

  const { mutate: postCheckEmail } = masterService.useMutationCheckEmail(
    () => {
      setIsLoading(false);
      AlertSuccess({
        text: t("back.forgot.reminder"),
        onOk: () => {
          navigate("/login");
        },
      });
    },
    () => {
      setIsLoading(false);
      AlertSuccess({
        text: t("back.forgot.reminder"),
        onOk: () => {
          navigate("/login");
        },
      });
    }
  );

  const onFinish = (values) => {
    setIsLoading(true);
    postCheckEmail({ values });
  };

  return (
    <AuthLayout>
      <AuthHeading title={t("back.forgot.forgotPassword")} subtitle={t("back.auth.forgotSubtitle")} />

      <CommonForm form={form} layout="vertical" requiredMark={false} onFinish={onFinish} autoComplete="off">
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

      <AuthSwitchLink question={t("back.auth.rememberPassword")} to="/login" label={t("back.forgot.login")} />
    </AuthLayout>
  );
}

export default Forgot;
