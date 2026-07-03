import { useLoginUserMutation } from "api/authApi";
import { AuthStoreType, LoginCredentialsType } from "authtypes";
import withAuth from "components/auth/withAuth";
import React, { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { AppDispatch } from "redux/store";
import { UserDetailsType } from "userstypes";
import {
  validateEmail,
  validatePassword,
} from "utility/validationutils/authValidationUtils";
import { extractErrorMessage } from "utility/reduxutils/errorUtils";
import { setAuthUserData } from "../redux/auth/authSlice";
import "./Auth.scss";

const Login = () => {
  const [formValues, setFormValues] = useState<LoginCredentialsType>({
    email: "",
    password: "",
  } as LoginCredentialsType);

  const [errors, setErrors] = useState<Partial<LoginCredentialsType>>(
    {} as Partial<LoginCredentialsType>
  );

  const [loginUser, { isLoading }] = useLoginUserMutation();

  const navigate = useNavigate();

  const dispatch = useDispatch<AppDispatch>();

  const navigateToHomepage = useCallback(() => {
    navigate("/note");
  }, [navigate]);

  const validateForm = (): Partial<LoginCredentialsType> => {
    const { email, password } = formValues;
    const newErrors: Partial<LoginCredentialsType> = {
      email: validateEmail(email),
      password: validatePassword(password),
    };

    return Object.fromEntries(
      Object.entries(newErrors).filter(([_, value]) => value)
    ) as Partial<LoginCredentialsType>;
  };

  const [loginError, setLoginError] = useState<string | null>(null);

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
    setLoginError(null);
  };

  const handleLoginSubmit = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
    } else {
      const { email, password } = formValues;
      const loginDetails: LoginCredentialsType = { email, password };
      loginUser(loginDetails)
        .unwrap()
        .then((res) => {
          const authState: AuthStoreType = {
            authLoading: false,
            authError: null,
            authUserData: res,
            loginSuccess: true,
            logoutSuccess: false,
          };
          dispatch(setAuthUserData(authState));
          navigateToHomepage();
        })
        .catch((err) => {
          const errorMsg = extractErrorMessage(err) || "登录失败，请检查邮箱和密码";
          setLoginError(errorMsg);
          const authState: AuthStoreType = {
            authLoading: false,
            authError: errorMsg,
            authUserData: {} as UserDetailsType,
            loginSuccess: false,
            logoutSuccess: false,
          };
          dispatch(setAuthUserData(authState));
        });
    }
  };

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
          <p>协作式笔记管理系统</p>
        </div>
        <form className="auth-card__form" onSubmit={handleLoginSubmit}>
          <div className="auth-card__field">
            <label className="auth-card__label">邮箱</label>
            <input
              className="auth-card__input"
              type="email"
              id="email"
              name="email"
              placeholder="name@example.com"
              value={formValues.email}
              onChange={handleChange}
            />
            <span className="auth-card__error">{errors.email}</span>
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
            />
            <span className="auth-card__error">{errors.password}</span>
          </div>
          <div className="auth-card__helper-row">
            <Link
              to="/forgot-password"
              className="auth-card__forgot-link"
            >
              忘记密码？
            </Link>
          </div>
          {loginError && (
            <div className="auth-card__error" style={{ textAlign: "center", marginBottom: "8px" }}>
              {loginError}
            </div>
          )}
          <button
            type="submit"
            className="auth-card__submit"
            disabled={isLoading}
          >
            {isLoading ? "登录中..." : "登 录"}
          </button>
          <div className="auth-card__footer">
            还没有账号？
            <Link to="/signup">立即注册</Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default withAuth(Login);
