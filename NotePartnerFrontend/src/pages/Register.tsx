import { ConfirmPasswordType, RegistrationDetailsType } from "authtypes";
import { useRegisterUserMutation, useSendRegisterCodeMutation } from "api/authApi";
import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
  validateVerificationCode,
} from "utility/validationutils/authValidationUtils";

import withAuth from "../components/auth/withAuth";
import { extractErrorMessage } from "../utility/reduxutils/errorUtils";
import "./Auth.scss";

const Register = () => {
  const [formValues, setFormValues] = useState<
    RegistrationDetailsType & ConfirmPasswordType
  >({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    verificationCode: "",
  } as RegistrationDetailsType & ConfirmPasswordType);
  const [errors, setErrors] = useState<
    Partial<RegistrationDetailsType & ConfirmPasswordType>
  >({} as Partial<RegistrationDetailsType & ConfirmPasswordType>);
  const [isPwdFocused, setIsPwdFocused] = useState(false);

  const [registerUser, { isLoading: isRegistering }] = useRegisterUserMutation();
  const [submitError, setSubmitError] = useState("");

  // 验证码相关状态
  const [codeSent, setCodeSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [sendCodeLoading, setSendCodeLoading] = useState(false);
  const [sendCodeError, setSendCodeError] = useState("");
  const [sendRegisterCode] = useSendRegisterCodeMutation();

  const navigate = useNavigate();

  // 倒计时逻辑
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleSendCode = useCallback(async () => {
    // 先验证邮箱格式
    const emailError = validateEmail(formValues.email);
    if (emailError) {
      setErrors((prev) => ({ ...prev, email: emailError }));
      return;
    }
    setSendCodeLoading(true);
    setSendCodeError("");
    try {
      await sendRegisterCode(formValues.email).unwrap();
      setCodeSent(true);
      setCountdown(60);
    } catch (err: unknown) {
      setSendCodeError(extractErrorMessage(err) || "验证码发送失败，请稍后重试");
    } finally {
      setSendCodeLoading(false);
    }
  }, [formValues.email, sendRegisterCode]);

  const validateForm = () => {
    const { fullName, email, password, confirmPassword, verificationCode } = formValues;

    const newErrors: Record<string, string> = {};

    const fullNameError = validateFullName(fullName);
    if (fullNameError) newErrors.fullName = fullNameError;

    const emailError = validateEmail(email);
    if (emailError) newErrors.email = emailError;

    const passwordError = validatePassword(password);
    if (passwordError) newErrors.password = passwordError;

    const confirmPasswordError = validateConfirmPassword(password, confirmPassword);
    if (confirmPasswordError) newErrors.confirmPassword = confirmPasswordError;

    if (!verificationCode) {
      newErrors.verificationCode = "请输入验证码";
    } else {
      const codeError = validateVerificationCode(verificationCode);
      if (codeError) newErrors.verificationCode = codeError;
    }

    return newErrors;
  };

  const handleChange = (event: { target: { name: string; value: string } }) => {
    const { name, value } = event.target;
    setFormValues((prevValues) => ({
      ...prevValues,
      [name]: value,
    }));
    setErrors((prevErrors) => ({
      ...prevErrors,
      [name]: null,
    }));
    setSubmitError("");
  };

  const handleSignupSubmit = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
    } else {
      const { fullName, email, password, confirmPassword, verificationCode } = formValues;
      const registrationDetails = { fullName, email, password, confirmPassword, verificationCode };
      registerUser(registrationDetails)
        .unwrap()
        .then(() => {
          navigate("/login");
        })
        .catch((error) => {
          setSubmitError(extractErrorMessage(error));
        });
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card auth-card--register">
        <div className="auth-card__logo">
          <div className="auth-card__logo-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="6" y="5" width="20" height="22" rx="4" stroke="currentColor" strokeWidth="2.5" />
              <line x1="10" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="10" y1="17" x2="19" y2="17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="10" y1="22" x2="16" y2="22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <circle cx="24" cy="24" r="4" fill="currentColor" />
            </svg>
          </div>
          <h1>NotePartner</h1>
          <p>协作式笔记管理系统</p>
        </div>
        <form className="auth-card__form" onSubmit={handleSignupSubmit}>
          {submitError && (
            <div className="auth-card__submit-error">{submitError}</div>
          )}
          <div className="auth-card__field">
            <label className="auth-card__label">姓名</label>
            <input
              className="auth-card__input"
              type="text"
              id="fullName"
              name="fullName"
              placeholder="Abc Xyz"
              value={formValues.fullName}
              onChange={handleChange}
            />
            <span className="auth-card__error">{errors.fullName}</span>
          </div>
          <div className="auth-card__field">
            <label className="auth-card__label">邮箱</label>
            <input
              className="auth-card__input"
              type="text"
              id="email"
              name="email"
              placeholder="name@example.com"
              value={formValues.email}
              onChange={handleChange}
            />
            <span className="auth-card__error">{errors.email}</span>
          </div>
          <div className="auth-card__field auth-card__field--verification">
            <label className="auth-card__label">邮箱验证码</label>
            <div className="auth-card__verification-row">
              <input
                className="auth-card__input auth-card__input--code"
                type="text"
                id="verificationCode"
                name="verificationCode"
                placeholder="6位验证码"
                maxLength={6}
                value={formValues.verificationCode}
                onChange={handleChange}
              />
              <button
                type="button"
                className="auth-card__send-code-btn"
                onClick={handleSendCode}
                disabled={countdown > 0 || sendCodeLoading || !formValues.email}
              >
                {countdown > 0
                  ? `${countdown}s`
                  : sendCodeLoading
                  ? "发送中..."
                  : codeSent
                  ? "重新发送"
                  : "获取验证码"}
              </button>
            </div>
            {sendCodeError && (
              <span className="auth-card__error">{sendCodeError}</span>
            )}
            {codeSent && !sendCodeError && (
              <span className="auth-card__success-msg">
                验证码已发送至 {formValues.email}
              </span>
            )}
            <span className="auth-card__error">{errors.verificationCode}</span>
          </div>
          <div className="auth-card__field">
            <label className="auth-card__label">密码</label>
            <input
              className="auth-card__input"
              type="password"
              id="password"
              name="password"
              placeholder="Abc@12345"
              value={formValues.password}
              onChange={handleChange}
              onFocus={() => setIsPwdFocused(true)}
              onBlur={() => setIsPwdFocused(false)}
            />
            {errors.password ? (
              <span className="auth-card__error">{errors.password}</span>
            ) : isPwdFocused ? (
              <span className="auth-card__hint">
                8-16 位，需包含数字、大小写字母及特殊字符
              </span>
            ) : null}
          </div>
          <div className="auth-card__field">
            <label className="auth-card__label">确认密码</label>
            <input
              className="auth-card__input"
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              placeholder="Abc@12345"
              value={formValues.confirmPassword}
              onChange={handleChange}
            />
            <span className="auth-card__error">
              {errors.confirmPassword}
            </span>
          </div>
          <button
            type="submit"
            className="auth-card__submit"
            disabled={isRegistering}
          >
            {isRegistering ? "注册中..." : "注 册"}
          </button>
          <div className="auth-card__footer">
            已有账号？
            <Link to="/login">立即登录</Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default withAuth(Register);
