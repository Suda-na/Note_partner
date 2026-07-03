import { AuthProps } from "authtypes";
import React, { ReactNode } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { clearAuthError } from "../../redux/auth/authSlice";
import { extractErrorMessage } from "../../utility/reduxutils/errorUtils";
import AuthCarousel from "./AuthCarousel";

const Auth = ({ children }: AuthProps): ReactNode => {
  const authError = useSelector((state: RootState) => state.auth.authError);
  const dispatch = useDispatch<AppDispatch>();

  const dismissError = () => {
    // 仅清除错误提示，不影响登录状态（修复关闭错误提示导致已登录用户被登出）
    dispatch(clearAuthError());
  };

  return (
    <div className="auth-wrapper">
      {authError && (
        <div className="auth-global-error" role="alert">
          <span>{extractErrorMessage(authError)}</span>
          <button
            type="button"
            className="auth-global-error__close"
            onClick={dismissError}
            aria-label="关闭"
          >
            &times;
          </button>
        </div>
      )}
      <div className="auth-layout">
        <div className="auth-content">{children}</div>
        <div className="auth-carousel__wrapper">
          <AuthCarousel />
        </div>
      </div>
    </div>
  );
};

export default Auth;
