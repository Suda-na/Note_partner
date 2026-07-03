import {
  CONFIRM_PWD_RQD,
  EMAIL_REGEX,
  EMAIL_RQD,
  EMAIL_WARN,
  FULLNAME_RQD,
  PWD_NOT_MATCH,
  PWD_REGEX,
  PWD_RQD,
  PWD_WARN,
} from "utility/miscsUtils";

export const validateEmail = (email: string): string => {
  if (!email) {
    return EMAIL_RQD;
  } else if (!EMAIL_REGEX.test(email)) {
    return EMAIL_WARN;
  }
  return "";
};

export const validatePassword = (password: string): string => {
  if (!password) {
    return PWD_RQD;
  } else if (!PWD_REGEX.test(password)) {
    return PWD_WARN;
  }
  return "";
};

export const validateFullName = (fullName: string): string => {
  if (!fullName) {
    return FULLNAME_RQD;
  }
  return "";
};

export const validateConfirmPassword = (
  password: string,
  confirmPassword: string
): string => {
  if (!confirmPassword) {
    return CONFIRM_PWD_RQD;
  } else if (password !== confirmPassword) {
    return PWD_NOT_MATCH;
  }
  return "";
};

export const VERIFICATION_CODE_RQD = "请输入验证码";
export const VERIFICATION_CODE_WARN = "验证码必须为6位数字";

export const validateVerificationCode = (code: string): string => {
  if (!code) {
    return VERIFICATION_CODE_RQD;
  } else if (!/^\d{6}$/.test(code)) {
    return VERIFICATION_CODE_WARN;
  }
  return "";
};
