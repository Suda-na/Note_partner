import { createApi } from "@reduxjs/toolkit/query/react";
import { LoginCredentialsType, RegistrationDetailsType } from "authtypes";
import { UserDetailsType } from "userstypes";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import {
  AUTH_URL,
  BASE_URL_V1,
  CHECK_USER_AUTH_URL,
  FORGOT_PASSWORD_URL,
  HTTP_METHODS,
  LOGIN_USER_URL,
  LOGOUT_USER_URL,
  REFRESH_TOKEN_URL,
  REGISTER_USER_URL,
  RESET_PASSWORD_URL,
  VERIFY_OTP_URL,
} from "./serviceUtils";

// 忘记密码 - 重置密码请求体（后端 resetPassword 改为 @RequestBody）
export type ResetPasswordRequest = {
  email: string;
  otp: string;
  newPassword: string;
};

// 忘记密码 - OTP 校验请求参数
export type VerifyOtpRequest = {
  email: string;
  otp: string;
};

export const authApi = createApi({
  reducerPath: "authApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + AUTH_URL),
  tagTypes: ["Validate"],
  endpoints: (builder) => ({
    loginUser: builder.mutation<UserDetailsType, LoginCredentialsType>({
      query: (loginCredentials) => ({
        url: LOGIN_USER_URL,
        method: HTTP_METHODS.POST,
        body: loginCredentials,
      }),
      transformResponse: (response: { object: UserDetailsType }) => {
        return response.object;
      },
    }),
    registerUser: builder.mutation<UserDetailsType, RegistrationDetailsType>({
      query: (registrationDetails) => ({
        url: REGISTER_USER_URL,
        method: HTTP_METHODS.POST,
        body: registrationDetails,
      }),
      transformResponse: (response: { object: UserDetailsType }) => {
        return response.object;
      },
    }),
    // 忘记密码 - 发送重置验证码
    forgotPassword: builder.mutation<boolean, string>({
      query: (email) => ({
        url: FORGOT_PASSWORD_URL,
        method: HTTP_METHODS.POST,
        params: { email },
      }),
      transformResponse: () => {
        return true;
      },
    }),
    // 发送注册验证码
    sendRegisterCode: builder.mutation<boolean, string>({
      query: (email) => ({
        url: "/send-register-code",
        method: HTTP_METHODS.POST,
        params: { email },
      }),
      transformResponse: () => {
        return true;
      },
    }),
    // 发送修改密码验证码
    sendPasswordCode: builder.mutation<boolean, string>({
      query: (email) => ({
        url: "/send-password-code",
        method: HTTP_METHODS.POST,
        params: { email },
      }),
      transformResponse: () => {
        return true;
      },
    }),
    refreshAccessToken: builder.mutation<UserDetailsType, void>({
      query: () => ({
        url: REFRESH_TOKEN_URL,
        method: HTTP_METHODS.POST,
      }),
      transformResponse: (response: { object: UserDetailsType }) => {
        return response.object;
      },
    }),
    logoutUser: builder.mutation<boolean, void>({
      query: () => ({
        url: LOGOUT_USER_URL,
        method: HTTP_METHODS.DELETE,
      }),
      transformResponse: (response: { object: boolean }) => {
        return response.object;
      },
    }),
    checkAuthorizedUser: builder.query<UserDetailsType, void>({
      query: () => ({
        url: CHECK_USER_AUTH_URL,
        method: HTTP_METHODS.GET,
      }),
      providesTags: ["Validate"],
      transformResponse: (response: { object: UserDetailsType }) => {
        return response.object;
      },
    }),
    // 忘记密码 - 校验 OTP
    verifyOtp: builder.mutation<boolean, VerifyOtpRequest>({
      query: ({ email, otp }) => ({
        url: VERIFY_OTP_URL,
        method: HTTP_METHODS.POST,
        params: { email, otp },
      }),
      transformResponse: (response: { object: boolean }) => {
        return response.object;
      },
    }),
    // 忘记密码 - 重置密码（后端改为 @RequestBody）
    resetPassword: builder.mutation<boolean, ResetPasswordRequest>({
      query: (body) => ({
        url: RESET_PASSWORD_URL,
        method: HTTP_METHODS.POST,
        body,
      }),
      transformResponse: (response: { object: boolean }) => {
        return response.object;
      },
    }),
    // 上传用户头像（后端端点：POST /auth/avatar）
    uploadAvatar: builder.mutation<UserDetailsType, File>({
      query: (file) => {
        const formData = new FormData();
        formData.append("avatar", file);
        return {
          url: "/avatar",
          method: HTTP_METHODS.POST,
          body: formData,
        };
      },
      transformResponse: (response: { object: UserDetailsType }) => {
        return response.object;
      },
      invalidatesTags: ["Validate"],
    }),
  }),
});

export const {
  useLoginUserMutation,
  useRegisterUserMutation,
  useForgotPasswordMutation,
  useSendRegisterCodeMutation,
  useSendPasswordCodeMutation,
  useRefreshAccessTokenMutation,
  useLogoutUserMutation,
  useLazyCheckAuthorizedUserQuery,
  useVerifyOtpMutation,
  useResetPasswordMutation,
  useUploadAvatarMutation,
} = authApi;
