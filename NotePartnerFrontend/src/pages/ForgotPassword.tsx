import {
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useVerifyOtpMutation,
} from "api/authApi";
import withAuth from "components/auth/withAuth";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PWD_WARN } from "utility/miscsUtils";
import {
  validateConfirmPassword,
  validateEmail,
  validatePassword,
  validateVerificationCode,
} from "utility/validationutils/authValidationUtils";
import { extractErrorMessage } from "utility/reduxutils/errorUtils";
import "./Auth.scss";

type Step = "email" | "otp" | "reset" | "success";

const ForgotPassword = () => {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [countdown, setCountdown] = useState(0);

  const [forgotPassword, { isLoading: isSending }] = useForgotPasswordMutation();
  const [verifyOtp, { isLoading: isVerifying }] = useVerifyOtpMutation();
  const [resetPassword, { isLoading: isResetting }] = useResetPasswordMutation();

  // 发送冷却倒计时
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const emailValid = !validateEmail(email);

  const handleSendCode = async () => {
    const validationError = validateEmail(email);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    try {
      const ok = await forgotPassword(email).unwrap();
      if (ok) {
        setInfoMsg("重置密码的验证码已发送至您的邮箱，请查收。");
        setCountdown(60);
      } else {
        setError("发送重置邮件失败，请稍后重试。");
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleEmailSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    handleSendCode();
  };

  const handleOtpSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const codeError = validateVerificationCode(otp);
    if (codeError) {
      setError(codeError);
      return;
    }
    setError("");
    verifyOtp({ email, otp })
      .unwrap()
      .then((ok) => {
        if (ok) {
          setStep("reset");
          setError("");
          setInfoMsg("");
        } else {
          setError("验证码错误或已过期，请重新输入。");
        }
      })
      .catch((err) => {
        setError(extractErrorMessage(err));
      });
  };

  const handleResetSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const pwdError = validatePassword(newPassword);
    if (pwdError) {
      setError(pwdError);
      return;
    }
    const confirmError = validateConfirmPassword(newPassword, confirmPassword);
    if (confirmError) {
      setError(confirmError);
      return;
    }
    setError("");
    resetPassword({ email, otp, newPassword })
      .unwrap()
      .then((ok) => {
        if (ok) {
          setStep("success");
          setError("");
        } else {
          setError("密码重置失败，验证码错误或已过期。");
        }
      })
      .catch((err) => {
        setError(extractErrorMessage(err));
      });
  };

  const handleResendCode = () => {
    if (countdown > 0) return;
    handleSendCode();
  };

  const renderEmailStep = () => (
    <form className="auth-card__form" onSubmit={handleEmailSubmit}>
      <div className="auth-card__field">
        <label className="auth-card__label">邮箱</label>
        <input
          className="auth-card__input"
          type="email"
          id="email"
          name="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
            setInfoMsg("");
          }}
        />
        <span className="auth-card__error">{error}</span>
        {infoMsg && <span className="auth-card__success">{infoMsg}</span>}
      </div>
      <button
        type="submit"
        className="auth-card__submit"
        disabled={isSending || !emailValid}
      >
        {isSending ? "发送中..." : "发送重置邮件"}
      </button>
      <div className="auth-card__footer">
        想起密码了？
        <Link to="/login">返回登录</Link>
      </div>
    </form>
  );

  const renderOtpStep = () => (
    <form className="auth-card__form" onSubmit={handleOtpSubmit}>
      <div className="auth-card__field auth-card__field--verification">
        <label className="auth-card__label">邮箱验证码</label>
        <div className="auth-card__verification-row">
          <input
            className="auth-card__input auth-card__input--code"
            type="text"
            id="otp"
            name="otp"
            placeholder="6位验证码"
            maxLength={6}
            value={otp}
            onChange={(e) => {
              setOtp(e.target.value);
              setError("");
            }}
          />
          <button
            type="button"
            className="auth-card__send-code-btn"
            onClick={handleResendCode}
            disabled={countdown > 0 || isSending}
          >
            {countdown > 0
              ? `${countdown}s`
              : isSending
              ? "发送中..."
              : "重新发送"}
          </button>
        </div>
        <span className="auth-card__success-msg">
          验证码已发送至 {email}
        </span>
        <span className="auth-card__error">{error}</span>
      </div>
      <button
        type="submit"
        className="auth-card__submit"
        disabled={isVerifying}
      >
        {isVerifying ? "校验中..." : "校验验证码"}
      </button>
      <div className="auth-card__footer">
        <Link to="/login">返回登录</Link>
      </div>
    </form>
  );

  const renderResetStep = () => (
    <form className="auth-card__form" onSubmit={handleResetSubmit}>
      <div className="auth-card__field">
        <label className="auth-card__label">新密码</label>
        <input
          className="auth-card__input"
          type="password"
          id="newPassword"
          name="newPassword"
          placeholder="Abc@12345"
          value={newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            setError("");
          }}
        />
        <span className="auth-card__error">
          {validatePassword(newPassword) ? `(${PWD_WARN})` : ""}
        </span>
      </div>
      <div className="auth-card__field">
        <label className="auth-card__label">确认新密码</label>
        <input
          className="auth-card__input"
          type="password"
          id="confirmPassword"
          name="confirmPassword"
          placeholder="Abc@12345"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            setError("");
          }}
        />
        <span className="auth-card__error">
          {validateConfirmPassword(newPassword, confirmPassword)}
        </span>
      </div>
      {error && <div className="auth-card__submit-error">{error}</div>}
      <button
        type="submit"
        className="auth-card__submit"
        disabled={isResetting}
      >
        {isResetting ? "重置中..." : "重置密码"}
      </button>
    </form>
  );

  const renderSuccessStep = () => (
    <div className="auth-card__form">
      <div className="auth-card__field">
        <span className="auth-card__success">
          密码重置成功，请使用新密码登录。
        </span>
      </div>
      <Link to="/login" className="auth-card__submit" style={{ textAlign: "center" }}>
        前往登录
      </Link>
    </div>
  );

  const subtitle =
    step === "email"
      ? "忘记密码"
      : step === "otp"
      ? "输入验证码"
      : step === "reset"
      ? "重置密码"
      : "重置成功";

  return (
    <div className="auth-page">
      <div className="auth-card">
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
          <p>{subtitle}</p>
        </div>
        {step === "email" && renderEmailStep()}
        {step === "otp" && renderOtpStep()}
        {step === "reset" && renderResetStep()}
        {step === "success" && renderSuccessStep()}
      </div>
    </div>
  );
};

export default withAuth(ForgotPassword);
