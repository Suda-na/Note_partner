import { createApi } from "@reduxjs/toolkit/query/react";
import { CreateLabelType, UpdateLabelType } from "labeltypes";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import { BASE_URL_V1, CREATE_LABEL_URL, DELETE_LABEL_URL, LABEL_FETCH_URL, LABEL_URL, UPDATE_LABEL_URL } from "./serviceUtils";

export const labelsApi = createApi({
  reducerPath: "labelsApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + LABEL_URL),
  tagTypes: ["Labels"],
  endpoints: (builder) => ({
    getAllLabels: builder.query<UpdateLabelType[], void>({
      query: () => ({ url: LABEL_FETCH_URL }),
      providesTags: ["Labels"],
      transformResponse: (response: { object: UpdateLabelType[] }) => {
        return response.object;
      },
    }),
    createLabel: builder.mutation<UpdateLabelType, CreateLabelType>({
      query: (labelData) => ({
        url: CREATE_LABEL_URL,
        method: "POST",
        body: labelData,
      }),
      invalidatesTags: ["Labels"],
      transformResponse: (response: { object: UpdateLabelType }) => {
        return response.object;
      },
    }),
    updateLabel: builder.mutation<UpdateLabelType, UpdateLabelType>({
      query: (labelData) => ({
        url: UPDATE_LABEL_URL,
        method: "PUT",
        body: labelData,
      }),
      invalidatesTags: ["Labels"],
      transformResponse: (response: { object: UpdateLabelType }) => {
        return response.object;
      },
    }),
    deleteLabel: builder.mutation<void, number>({
      query: (id) => ({
        url: DELETE_LABEL_URL,
        method: "DELETE",
        params: { id },
      }),
      invalidatesTags: ["Labels"],
    }),
  }),
});

export const {
  useLazyGetAllLabelsQuery,
  useCreateLabelMutation,
  useUpdateLabelMutation,
  useDeleteLabelMutation,
} = labelsApi;
