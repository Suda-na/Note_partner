import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { CreateCollaboratorType, UpdateCollaboratorType } from "notetypes";
import { ApiResponse } from "responsetypes";
import {
  BASE_URL_V1,
  CHECK_USER_URL,
  HTTP_METHODS,
  USER_URL,
} from "./serviceUtils";

export const usersApi = createApi({
  reducerPath: "usersApi",
  baseQuery: fetchBaseQuery({
    baseUrl: BASE_URL_V1 + USER_URL,
    credentials: "include",
    mode: "cors",
  }),
  tagTypes: ["Users"],
  endpoints: (builder) => ({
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
  }),
});

export const { useLazyCheckUserExistQuery } = usersApi;
