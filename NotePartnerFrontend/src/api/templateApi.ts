import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import { BASE_URL_V1 } from "./serviceUtils";
import { ApiResponse } from "types/api";

// 模板类型
export interface NoteTemplate {
  id: number;
  name: string;
  description: string;
  content: string;
  category: string;
  icon: string;
  isSystem: boolean;
  userId: number | null;
  usageCount: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export const templateApi = createApi({
  reducerPath: "templateApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + "/templates"),
  tagTypes: ["Templates"],

  endpoints: (builder) => ({
    // 获取所有可用模板
    getAllTemplates: builder.query<NoteTemplate[], void>({
      query: () => "",
      transformResponse: (response: ApiResponse<NoteTemplate[]>) => {
        return response.object;
      },
      providesTags: ["Templates"],
    }),

    // 按分类获取模板
    getTemplatesByCategory: builder.query<NoteTemplate[], string>({
      query: (category) => `/category?category=${encodeURIComponent(category)}`,
      transformResponse: (response: ApiResponse<NoteTemplate[]>) => {
        return response.object;
      },
    }),

    // 获取所有分类
    getAllCategories: builder.query<string[], void>({
      query: () => "/categories",
      transformResponse: (response: ApiResponse<string[]>) => {
        return response.object;
      },
    }),

    // 搜索模板
    searchTemplates: builder.query<NoteTemplate[], string>({
      query: (keyword) => `/search?keyword=${encodeURIComponent(keyword)}`,
      transformResponse: (response: ApiResponse<NoteTemplate[]>) => {
        return response.object;
      },
    }),

    // 获取热门模板
    getPopularTemplates: builder.query<NoteTemplate[], number>({
      query: (limit = 5) => `/popular?limit=${limit}`,
      transformResponse: (response: ApiResponse<NoteTemplate[]>) => {
        return response.object;
      },
    }),

    // 获取模板详情
    getTemplate: builder.query<NoteTemplate, number>({
      query: (id) => `/${id}`,
      transformResponse: (response: ApiResponse<NoteTemplate>) => {
        return response.object;
      },
    }),

    // 使用模板（记录使用次数）
    useTemplate: builder.mutation<void, number>({
      query: (id) => ({
        url: `/${id}/use`,
        method: "POST",
      }),
    }),
  }),
});

export const {
  useGetAllTemplatesQuery,
  useGetTemplatesByCategoryQuery,
  useGetAllCategoriesQuery,
  useSearchTemplatesQuery,
  useGetPopularTemplatesQuery,
  useGetTemplateQuery,
  useUseTemplateMutation,
} = templateApi;