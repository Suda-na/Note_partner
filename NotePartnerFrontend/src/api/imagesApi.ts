import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import {
  BASE_URL_V1,
  HTTP_METHODS,
  IMAGE_URL,
  IMAGE_UPLOAD_URL,
} from "./serviceUtils";

export const imagesApi = createApi({
  reducerPath: "imagesApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + IMAGE_URL),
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
