import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import { BASE_URL_V1, NOTE_URL } from "./serviceUtils";
import { ApiResponse } from "types/api";

// 知识图谱节点类型
export interface GraphNode {
  id: string;
  type: "note" | "label";
  label: string;
  content?: string;
  color?: string;
  size: number;
}

// 知识图谱连线类型
export interface GraphLink {
  source: string;
  target: string;
  type: "shared_labels" | "has_label";
  weight: number;
  label?: string;
}

// 知识图谱数据类型
export interface KnowledgeGraphData {
  nodes: GraphNode[];
  links: GraphLink[];
  totalNotes: number;
  totalLabels: number;
}

export const knowledgeGraphApi = createApi({
  reducerPath: "knowledgeGraphApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + NOTE_URL + "/graph"),
  tagTypes: ["KnowledgeGraph"],

  endpoints: (builder) => ({
    // 获取当前用户的知识图谱数据
    getKnowledgeGraph: builder.query<KnowledgeGraphData, void>({
      query: () => "",
      transformResponse: (response: ApiResponse<KnowledgeGraphData>) => {
        return response.object;
      },
      providesTags: ["KnowledgeGraph"],
    }),
  }),
});

export const { useGetKnowledgeGraphQuery } = knowledgeGraphApi;