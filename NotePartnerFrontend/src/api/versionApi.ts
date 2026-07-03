import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import { BASE_URL_V1, NOTE_URL } from "./serviceUtils";
import { ApiResponse } from "types/api";

// 版本历史类型
export interface NoteVersion {
  id: number;
  noteId: number;
  userId: number;
  versionNumber: number;
  title: string;
  content: string;
  changeDescription: string;
  createdAt: string;
}

// 版本历史分页响应
export interface VersionHistoryResponse {
  content: NoteVersion[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

// 版本查询参数
export interface VersionQueryParams {
  noteId: number;
  page?: number;
  size?: number;
}

export const versionApi = createApi({
  reducerPath: "versionApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + NOTE_URL + "/versions"),
  tagTypes: ["Versions"],

  endpoints: (builder) => ({
    // 获取笔记的版本历史列表
    getVersionHistory: builder.query<VersionHistoryResponse, VersionQueryParams>({
      query: ({ noteId, page = 0, size = 20 }) => ({
        url: "",
        params: { noteId, page, size },
      }),
      transformResponse: (response: ApiResponse<VersionHistoryResponse>) => {
        return response.object;
      },
      providesTags: (result, error, { noteId }) => [
        { type: "Versions", id: noteId },
      ],
    }),

    // 获取笔记的特定版本
    getVersion: builder.query<NoteVersion, { noteId: number; versionNumber: number }>({
      query: ({ noteId, versionNumber }) => ({
        url: "/detail",
        params: { noteId, versionNumber },
      }),
      transformResponse: (response: ApiResponse<NoteVersion>) => {
        return response.object;
      },
    }),

    // 获取笔记的最新版本
    getLatestVersion: builder.query<NoteVersion, { noteId: number }>({
      query: ({ noteId }) => ({
        url: "/latest",
        params: { noteId },
      }),
      transformResponse: (response: ApiResponse<NoteVersion>) => {
        return response.object;
      },
      providesTags: (result, error, { noteId }) => [
        { type: "Versions", id: `${noteId}-latest` },
      ],
    }),

    // 获取笔记的版本数量
    getVersionCount: builder.query<number, { noteId: number }>({
      query: ({ noteId }) => ({
        url: "/count",
        params: { noteId },
      }),
      transformResponse: (response: ApiResponse<number>) => {
        return response.object;
      },
    }),

    // 回滚笔记到指定版本
    rollbackToVersion: builder.mutation<NoteVersion, { noteId: number; versionNumber: number }>({
      query: ({ noteId, versionNumber }) => ({
        url: "/rollback",
        method: "POST",
        params: { noteId, versionNumber },
      }),
      transformResponse: (response: ApiResponse<NoteVersion>) => {
        return response.object;
      },
      invalidatesTags: (result, error, { noteId }) => [
        { type: "Versions", id: noteId },
        { type: "Versions", id: `${noteId}-latest` },
      ],
    }),
  }),
});

export const {
  useGetVersionHistoryQuery,
  useGetVersionQuery,
  useGetLatestVersionQuery,
  useGetVersionCountQuery,
  useRollbackToVersionMutation,
} = versionApi;
