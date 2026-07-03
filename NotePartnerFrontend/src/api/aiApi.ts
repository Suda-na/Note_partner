import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import { BASE_URL_V1, HTTP_METHODS } from "./serviceUtils";

const AI_URL = "/ai";

export interface PublicAIConfig {
  ai_provider: string;
  ai_model_name: string;
  ai_summary_enabled: boolean;
  ai_search_enabled: boolean;
  ai_assistant_enabled: boolean;
  ai_auto_tag_enabled: boolean;
  ai_content_review_enabled: boolean;
  ai_daily_limit_per_user: number;
  ai_ready: boolean;
}

/** 从后端 SuccessResponse 中提取 object 字段 */
const extractAIData = (response: { statusCode: number; message: string; object: { success: boolean; data: string } }): { success: boolean; data: string } => {
  return response.object;
};

export const aiApi = createApi({
  reducerPath: "aiApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + AI_URL),
  tagTypes: ["AI"],
  endpoints: (builder) => ({
    // 智能摘要
    generateSummary: builder.mutation<
      { success: boolean; data: string },
      { content: string; maxLength?: number }
    >({
      query: (body) => ({
        url: "/summary",
        method: HTTP_METHODS.POST,
        body,
      }),
      transformResponse: extractAIData,
    }),

    // AI写作助手
    polishContent: builder.mutation<
      { success: boolean; data: string },
      { content: string }
    >({
      query: (body) => ({
        url: "/assistant/polish",
        method: HTTP_METHODS.POST,
        body,
      }),
      transformResponse: extractAIData,
    }),

    expandContent: builder.mutation<
      { success: boolean; data: string },
      { content: string }
    >({
      query: (body) => ({
        url: "/assistant/expand",
        method: HTTP_METHODS.POST,
        body,
      }),
      transformResponse: extractAIData,
    }),

    condenseContent: builder.mutation<
      { success: boolean; data: string },
      { content: string }
    >({
      query: (body) => ({
        url: "/assistant/condense",
        method: HTTP_METHODS.POST,
        body,
      }),
      transformResponse: extractAIData,
    }),

    translateContent: builder.mutation<
      { success: boolean; data: string },
      { content: string; targetLang: string }
    >({
      query: (body) => ({
        url: "/assistant/translate",
        method: HTTP_METHODS.POST,
        body,
      }),
      transformResponse: extractAIData,
    }),

    continueWriting: builder.mutation<
      { success: boolean; data: string },
      { content: string }
    >({
      query: (body) => ({
        url: "/assistant/continue",
        method: HTTP_METHODS.POST,
        body,
      }),
      transformResponse: extractAIData,
    }),

    // 标签推荐
    recommendTags: builder.mutation<
      { success: boolean; data: string },
      { content: string; existingLabels?: string }
    >({
      query: (body) => ({
        url: "/tags/recommend",
        method: HTTP_METHODS.POST,
        body,
      }),
      transformResponse: extractAIData,
    }),

    // 公开 AI 配置（功能开关）
    getPublicAIConfig: builder.query<PublicAIConfig, void>({
      query: () => ({
        url: "/config",
        method: HTTP_METHODS.GET,
      }),
      transformResponse: (response: { statusCode: number; message: string; object: PublicAIConfig }) => response.object,
    }),
  }),
});

export const {
  useGenerateSummaryMutation,
  usePolishContentMutation,
  useExpandContentMutation,
  useCondenseContentMutation,
  useTranslateContentMutation,
  useContinueWritingMutation,
  useRecommendTagsMutation,
  useGetPublicAIConfigQuery,
} = aiApi;