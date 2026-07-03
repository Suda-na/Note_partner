import { ReactNodeHOCProps } from "@types/global";
import { UserDetailsType } from "@types/userstypes";

export type LoginCredentialsType = {
  email: string;
  password: string;
};

export type TokenString = {
  token: string;
};

export type LoginPropsType = {
  setToken: (token: tokenString) => void;
};

export type RegistrationDetailsType = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  verificationCode: string;
};

export type ConfirmPasswordType = {
  confirmPassword: string;
};

export interface AuthProps extends ReactNodeHOCProps {}

export type WithAuthProps = {
  setToken: (token: string) => void;
};

export type AuthStoreType = {
  authLoading: boolean;
  loginSuccess: boolean;
  logoutSuccess: boolean;
  authUserData: UserDetailsType;
  authError: string | null;
};
