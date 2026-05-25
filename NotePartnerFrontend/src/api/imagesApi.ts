import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import {
  BASE_URL_V1,
  HTTP_METHODS,
  IMAGE_URL,
  IMAGE_UPLOAD_URL,
} from "./serviceUtils";

export const imagesApi = createApi({
  reducerPath: "imagesApi",
  baseQuery: fetchBaseQuery({
    baseUrl: BASE_URL_V1 + IMAGE_URL,
    credentials: "include",
    mode: "cors",
  }),
  tagTypes: ["Images"],
  endpoints: (builder) => ({
    uploadImage: builder.mutation<string, File>({
      query: (file) => {
        const formData = new FormData();
        formData.append("file", file);
        return {
          url: IMAGE_UPLOAD_URL,
          method: HTTP_METHODS.POST,
          body: formData,
        };
      },
      transformResponse: (response: { object: string }) => {
        return response.object;
      },
    }),
  }),
});

export const { useUploadImageMutation } = imagesApi;
