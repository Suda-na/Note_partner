import { createApi } from "@reduxjs/toolkit/query/react";
import {
  CreateNoteFolderType,
  NoteFolderTreeType,
  NoteFolderType,
  UpdateNoteFolderType,
} from "notetypes";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import {
  BASE_URL_V1,
  NOTE_FOLDER_URL,
  NOTE_FOLDERS_URL,
  NOTE_URL,
} from "./serviceUtils";

export const foldersApi = createApi({
  reducerPath: "foldersApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + NOTE_URL),
  tagTypes: ["Folders"],
  endpoints: (builder) => ({
    getFolderTree: builder.query<NoteFolderTreeType[], void>({
      query: () => ({ url: NOTE_FOLDERS_URL }),
      providesTags: ["Folders"],
      transformResponse: (response: { object: NoteFolderTreeType[] }) => {
        return response.object;
      },
    }),
    createFolder: builder.mutation<NoteFolderType, CreateNoteFolderType>({
      query: (folderData) => ({
        url: NOTE_FOLDER_URL,
        method: "POST",
        body: folderData,
      }),
      invalidatesTags: ["Folders"],
      transformResponse: (response: { object: NoteFolderType }) => {
        return response.object;
      },
    }),
    updateFolder: builder.mutation<NoteFolderType, { id: number; data: UpdateNoteFolderType }>({
      query: ({ id, data }) => ({
        url: `${NOTE_FOLDER_URL}/${id}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["Folders"],
      transformResponse: (response: { object: NoteFolderType }) => {
        return response.object;
      },
    }),
    deleteFolder: builder.mutation<void, number>({
      query: (id) => ({
        url: `${NOTE_FOLDER_URL}/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Folders"],
    }),
    moveFolder: builder.mutation<NoteFolderType, { id: number; parentId?: number; sortOrder?: number }>({
      query: ({ id, parentId, sortOrder }) => ({
        url: `/folder/${id}/move`,
        method: "PUT",
        params: { parentId, sortOrder },
      }),
      invalidatesTags: ["Folders"],
      transformResponse: (response: { object: NoteFolderType }) => {
        return response.object;
      },
    }),
    getFolderPath: builder.query<NoteFolderType[], number>({
      query: (id) => ({ url: `/folder/${id}/path` }),
      providesTags: (_result, _error, id) => [{ type: "Folders", id }],
      transformResponse: (response: { object: NoteFolderType[] }) => {
        return response.object;
      },
    }),
  }),
});

export const {
  useGetFolderTreeQuery,
  useLazyGetFolderTreeQuery,
  useCreateFolderMutation,
  useUpdateFolderMutation,
  useDeleteFolderMutation,
  useMoveFolderMutation,
  useGetFolderPathQuery,
  useLazyGetFolderPathQuery,
} = foldersApi;
