import { Button, Input } from 'antd';
import CommonForm from "components/commonForm";
import { AlertError, AlertLoading, AlertSuccess, AlertWarning, AlertClosed, AlertConfirm } from 'components/alert';
import React, { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom';
import masterService from 'services/master.services';
import { handleQueryStatus } from 'utils/index';
import { LockOutlined } from "@ant-design/icons";
import AuthLayout, { AuthHeading, AuthSwitchLink } from "components/authLayout";
import { useTranslation } from "react-i18next";

function ChangePassword() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: tokenData, ...other } = masterService.useQueryGetUserToken({ id });

  const { mutate: updatePassword } = masterService.useMutationUpdatePasswordUserToken(
    (res) => {
      AlertClosed();
      const { success, message } = res;
      if (success) {
        AlertSuccess({
          text: t("back.reset.resetSuccess"),
          onOk: () => {
            navigate("/login");
          },
        });
      } else {
        AlertError({ text: message });
      }
    },
    (err) => {
      AlertClosed();
      console.log(err)
      AlertError({ text: `CHANGE_PASSWORD : ${err?.response?.data?.message}` });
    }
  );

  const onFinish = (values) => {
    const { newPassword, confirmPassword } = values;
    if (newPassword !== confirmPassword) {
      AlertWarning({ text: t("general.matchPassword") });
    } else {
      AlertConfirm({
        onOk: () => {
          let isUpdate = {
            id,
            npw: newPassword,
          };
          AlertLoading({});
          updatePassword(isUpdate);
        },
      });
    }
  };

  useEffect(() => {
    handleQueryStatus(other, () => {
      const { success, data } = tokenData;
      if (!data && success) {
        AlertWarning({
          text: t("back.reset.expiredOrUsed"),
          onOk: () => {
            navigate("/login");
          },
        });
      }
    })
  }, [tokenData, other.fetchStatus]);

  const passwordRules = (requiredMessage) => [
    { required: true, message: requiredMessage },
    { min: 8, message: t("validation.minPassword") },
    { pattern: /^(?=.*[a-zA-Z])(?=.*\d).+$/, message: t("validation.patternPassword") },
  ];

  return (
    <AuthLayout>
      <AuthHeading title={t("back.reset.resetPassword")} subtitle={t("back.auth.resetSubtitle")} />

      <CommonForm name="change_form" layout="vertical" requiredMark={false} onFinish={onFinish} autoComplete="off">
        <CommonForm.Item
          name="newPassword"
          label={t("back.reset.newPassword")}
          rules={passwordRules(t("required.newPassword"))}
        >
          <Input.Password
            size="large"
            prefix={<LockOutlined />}
            placeholder={t("back.auth.newPasswordPlaceholder")}
            autoComplete="new-password"
          />
        </CommonForm.Item>
        <CommonForm.Item
          name="confirmPassword"
          label={t("back.reset.confirmNewPassword")}
          rules={passwordRules(t("required.confirmPassword"))}
        >
          <Input.Password
            size="large"
            prefix={<LockOutlined />}
            placeholder={t("back.auth.confirmPasswordPlaceholder")}
            autoComplete="new-password"
          />
        </CommonForm.Item>
        <Button type="primary" size="large" htmlType="submit" block className="mt-1">
          {t("back.reset.ok")}
        </Button>
      </CommonForm>

      <AuthSwitchLink question={t("back.auth.rememberPassword")} to="/login" label={t("back.register.login")} />
    </AuthLayout>
  )
}

export default ChangePassword
