import { createApi } from "@reduxjs/toolkit/query/react";
import { CreateCollaboratorType, UpdateCollaboratorType } from "notetypes";
import { ApiResponse } from "responsetypes";
import { UserDetailsType } from "userstypes";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import {
  BASE_URL_V1,
  CHECK_USER_URL,
  HTTP_METHODS,
  USER_URL,
} from "./serviceUtils";

export type UpdateProfileRequest = {
  fullName: string;
};

export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
  verificationCode: string;
};

export const usersApi = createApi({
  reducerPath: "usersApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + USER_URL),
  tagTypes: ["Users", "Profile"],
  endpoints: (builder) => ({
    fetchAllUsers: builder.query<UserDetailsType[], void>({
      query: () => ({
        url: "/get",
        method: HTTP_METHODS.GET,
      }),
      transformResponse: (response: { object: UserDetailsType[] }) => {
        return response.object;
      },
      providesTags: ["Users"],
    }),
    checkUserExist: builder.query<
      UpdateCollaboratorType,
      CreateCollaboratorType
    >({
      query: (collaborator) => ({
        url: `${CHECK_USER_URL}/${collaborator.email}`,
        method: HTTP_METHODS.GET,
      }),
      transformResponse: (response: { object: UpdateCollaboratorType }) => {
        return response.object;
      },
      transformErrorResponse: (error: {
        data: ApiResponse<string>;
        status: number;
      }) => {
        return error;
      },
    }),
    updateProfile: builder.mutation<UserDetailsType, UpdateProfileRequest>({
      query: (body) => ({
        url: "/me",
        method: HTTP_METHODS.PUT,
        body,
        credentials: "include",
      }),
      transformResponse: (response: { object: UserDetailsType }) => {
        return response.object;
      },
      invalidatesTags: ["Profile"],
    }),
    changePassword: builder.mutation<boolean, ChangePasswordRequest>({
      query: (body) => ({
        url: "/me/password",
        method: HTTP_METHODS.PUT,
        body,
        credentials: "include",
      }),
      transformResponse: (response: { object: boolean }) => {
        return response.object;
      },
    }),
  }),
});

export const { useFetchAllUsersQuery, useLazyFetchAllUsersQuery, useLazyCheckUserExistQuery, useUpdateProfileMutation, useChangePasswordMutation } = usersApi;
