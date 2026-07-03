import { createApi } from "@reduxjs/toolkit/query/react";
import {
  ByIdTransformType,
  CreateNoteType,
  NotesStateType,
  PaginationStateType,
  UpdateColorType,
  UpdateNoteType,
} from "notetypes";
import {
  updateArchiveNote,
  updateColorNote,
  updateDraftNote,
  updatePinNote,
  updateTrashNote,
} from "./requests/NoteMutations";
import { createBaseQueryWithReauth } from "./baseQueryWithReauth";
import {
  BASE_URL_V1,
  CREATE_NOTE_URL,
  HTTP_METHODS,
  LABEL_URL,
  NOTE_DELETE_URL,
  NOTE_FETCH_ALL_URL,
  NOTE_FETCH_ARCHIVE_URL,
  NOTE_FETCH_BY_REMINDER_URL,
  NOTE_FETCH_TRASH_URL,
  NOTE_FETCH_URL,
  NOTE_FOLDER_URL,
  NOTE_UPDATE_ARCHIVE_URL,
  NOTE_UPDATE_COLOR_URL,
  NOTE_UPDATE_PIN_URL,
  NOTE_UPDATE_TRASH_URL,
  NOTE_UPDATE_URL,
  NOTE_URL,
} from "./serviceUtils";
import { SpringDataPage, ApiResponse } from "types/api";

export interface PaginationParams {
  page?: number;
  size?: number;
}

const DEFAULT_PAGE_SIZE = 20;

/** 从后端分页响应中提取笔记数组和分页信息 */
const extractPaginatedData = (response: ApiResponse<SpringDataPage<UpdateNoteType> | UpdateNoteType[]>): { notes: UpdateNoteType[]; pagination: PaginationStateType } => {
  const pageObj = response.object;
  // 后端返回 Spring Data Page 对象
  if (pageObj && typeof pageObj === "object" && "content" in pageObj && Array.isArray(pageObj.content)) {
    const notesArray: UpdateNoteType[] = pageObj.content;
    const pagination: PaginationStateType = {
      currentPage: pageObj.number ?? 0,
      pageSize: pageObj.size ?? DEFAULT_PAGE_SIZE,
      totalElements: pageObj.totalElements ?? 0,
      totalPages: pageObj.totalPages ?? 0,
      hasNext: !(pageObj.last ?? true),
    };
    return { notes: notesArray, pagination };
  }
  // 兼容非分页响应（旧接口或后端未分页）
  const notes = Array.isArray(pageObj) ? pageObj : [];
  return {
    notes,
    pagination: {
      currentPage: 0,
      pageSize: DEFAULT_PAGE_SIZE,
      totalElements: notes.length,
      totalPages: 1,
      hasNext: false,
    },
  };
};

/** 将笔记数组转为 notesById 映射 */
const notesToById = (notes: UpdateNoteType[]): Record<number, UpdateNoteType> => {
  return notes.reduce((acc: Record<number, UpdateNoteType>, note: UpdateNoteType) => {
    acc[note.id] = note;
    return acc;
  }, {});
};

export const notesApi = createApi({
  reducerPath: "notesApi",
  baseQuery: createBaseQueryWithReauth(BASE_URL_V1 + NOTE_URL),
  tagTypes: ["Notes"],

  endpoints: (builder) => ({
    getAllNotes: builder.query<NotesStateType, PaginationParams | void>({
      query: (params) => ({
        url: NOTE_FETCH_ALL_URL,
        params: { page: (params as PaginationParams)?.page ?? 0, size: (params as PaginationParams)?.size ?? DEFAULT_PAGE_SIZE },
      }),
      serializeQueryArgs: () => "getAllNotes",
      keepUnusedDataFor: 60,
      transformResponse: (response: ApiResponse<SpringDataPage<UpdateNoteType> | UpdateNoteType[]>) => {
        const { notes, pagination } = extractPaginatedData(response);
        return {
          notes,
          notesById: notesToById(notes),
          pagination,
        };
      },
      merge: (currentCache, newItems) => {
        // 首页请求直接替换（刷新场景）
        if (newItems.pagination?.currentPage === 0) {
          return newItems;
        }
        // 后续页追加
        const mergedNotes = [...currentCache.notes, ...newItems.notes];
        const mergedById = { ...currentCache.notesById, ...notesToById(newItems.notes) };
        return {
          notes: mergedNotes,
          notesById: mergedById,
          pagination: newItems.pagination,
        };
      },

      providesTags: (result) =>
        result
          ? [
              ...result.notes.map(({ id }) => ({ type: "Notes" as const, id })),
              { type: "Notes", id: "LIST" },
            ]
          : [{ type: "Notes", id: "LIST" }],
    }),

    fetchNotesByLabels: builder.query<ByIdTransformType, void>({
      query: () => LABEL_URL + NOTE_FETCH_ALL_URL,
      transformResponse: (response: { object: ByIdTransformType }) => {
        return response.object;
      },
    }),

    getNotesByFolder: builder.query<NotesStateType, { folderId: number } & PaginationParams>({
      query: ({ folderId, page = 0, size = DEFAULT_PAGE_SIZE }) => ({
        url: `${NOTE_FOLDER_URL}/${folderId}`,
        params: { page, size },
      }),
      serializeQueryArgs: ({ queryArgs }) => `getNotesByFolder-${queryArgs.folderId}`,
      keepUnusedDataFor: 60,
      transformResponse: (response: ApiResponse<SpringDataPage<UpdateNoteType> | UpdateNoteType[]>) => {
        const { notes, pagination } = extractPaginatedData(response);
        return { notes, notesById: notesToById(notes), pagination };
      },
      merge: (currentCache, newItems) => {
        if (newItems.pagination?.currentPage === 0) {
          return newItems;
        }
        const mergedNotes = [...currentCache.notes, ...newItems.notes];
        const mergedById = { ...currentCache.notesById, ...notesToById(newItems.notes) };
        return { notes: mergedNotes, notesById: mergedById, pagination: newItems.pagination };
      },
      providesTags: (result) =>
        result
          ? [
              ...result.notes.map(({ id }) => ({ type: "Notes" as const, id })),
              { type: "Notes", id: "FOLDER_LIST" },
            ]
          : [{ type: "Notes", id: "FOLDER_LIST" }],
    }),

    getTrashNotes: builder.query<NotesStateType, PaginationParams | void>({
      query: (params) => ({
        url: NOTE_FETCH_TRASH_URL,
        params: { page: (params as PaginationParams)?.page ?? 0, size: (params as PaginationParams)?.size ?? DEFAULT_PAGE_SIZE },
      }),
      serializeQueryArgs: () => "getTrashNotes",
      keepUnusedDataFor: 60,
      transformResponse: (response: ApiResponse<SpringDataPage<UpdateNoteType> | UpdateNoteType[]>) => {
        const { notes, pagination } = extractPaginatedData(response);
        return { notes, notesById: notesToById(notes), pagination };
      },
      merge: (currentCache, newItems) => {
        if (newItems.pagination?.currentPage === 0) {
          return newItems;
        }
        const mergedNotes = [...currentCache.notes, ...newItems.notes];
        const mergedById = { ...currentCache.notesById, ...notesToById(newItems.notes) };
        return { notes: mergedNotes, notesById: mergedById, pagination: newItems.pagination };
      },

      providesTags: (result) =>
        result
          ? [
              ...result.notes.map(({ id }) => ({ type: "Notes" as const, id })),
              { type: "Notes", id: "TRASH_LIST" },
            ]
          : [{ type: "Notes", id: "TRASH_LIST" }],
    }),

    getArchiveNotes: builder.query<NotesStateType, PaginationParams | void>({
      query: (params) => ({
        url: NOTE_FETCH_ARCHIVE_URL,
        params: { page: (params as PaginationParams)?.page ?? 0, size: (params as PaginationParams)?.size ?? DEFAULT_PAGE_SIZE },
      }),
      serializeQueryArgs: () => "getArchiveNotes",
      keepUnusedDataFor: 60,
      transformResponse: (response: ApiResponse<SpringDataPage<UpdateNoteType> | UpdateNoteType[]>) => {
        const { notes, pagination } = extractPaginatedData(response);
        return { notes, notesById: notesToById(notes), pagination };
      },
      merge: (currentCache, newItems) => {
        if (newItems.pagination?.currentPage === 0) {
          return newItems;
        }
        const mergedNotes = [...currentCache.notes, ...newItems.notes];
        const mergedById = { ...currentCache.notesById, ...notesToById(newItems.notes) };
        return { notes: mergedNotes, notesById: mergedById, pagination: newItems.pagination };
      },

      providesTags: (result) =>
        result
          ? [
              ...result.notes.map(({ id }) => ({ type: "Notes" as const, id })),
              { type: "Notes", id: "ARCHIVE_LIST" },
            ]
          : [{ type: "Notes", id: "ARCHIVE_LIST" }],
    }),

    getReminderNotes: builder.query<NotesStateType, PaginationParams | void>({
      query: (params) => ({
        url: NOTE_FETCH_BY_REMINDER_URL,
        params: { page: (params as PaginationParams)?.page ?? 0, size: (params as PaginationParams)?.size ?? DEFAULT_PAGE_SIZE },
      }),
      serializeQueryArgs: () => "getReminderNotes",
      keepUnusedDataFor: 60,
      transformResponse: (response: ApiResponse<SpringDataPage<UpdateNoteType> | UpdateNoteType[]>) => {
        const { notes, pagination } = extractPaginatedData(response);
        return { notes, notesById: notesToById(notes), pagination };
      },
      merge: (currentCache, newItems) => {
        if (newItems.pagination?.currentPage === 0) {
          return newItems;
        }
        const mergedNotes = [...currentCache.notes, ...newItems.notes];
        const mergedById = { ...currentCache.notesById, ...notesToById(newItems.notes) };
        return { notes: mergedNotes, notesById: mergedById, pagination: newItems.pagination };
      },

      providesTags: (result) =>
        result
          ? [
              ...result.notes.map(({ id }) => ({ type: "Notes" as const, id })),
              { type: "Notes", id: "REMINDER_LIST" },
            ]
          : [{ type: "Notes", id: "REMINDER_LIST" }],
    }),

    createNote: builder.mutation<UpdateNoteType, CreateNoteType>({
      query: (noteData) => ({
        url: CREATE_NOTE_URL,
        method: HTTP_METHODS.POST,
        body: noteData,
      }),
      transformResponse: (response: { object: UpdateNoteType }) => {
        return response.object;
      },
      async onQueryStarted(noteData, { dispatch, queryFulfilled }) {
        try {
          const { data: createdNote } = await queryFulfilled;
          // 更新主列表缓存
          dispatch(
            notesApi.util.updateQueryData(
              "getAllNotes",
              undefined,
              (result) => {
                result.notes.unshift(createdNote);
                result.notesById[createdNote.id] = createdNote;
                return result;
              }
            )
          );
          // 如果笔记属于某个文件夹，更新对应的文件夹笔记列表缓存
          if (createdNote.folderId) {
            dispatch(
              notesApi.util.updateQueryData(
                "getNotesByFolder",
                { folderId: createdNote.folderId },
                (result) => {
                  // 检查缓存是否存在，如果存在则添加笔记
                  if (result && result.notes) {
                    // 避免重复添加
                    if (!result.notes.find((note: UpdateNoteType) => note.id === createdNote.id)) {
                      result.notes.unshift(createdNote);
                      result.notesById[createdNote.id] = createdNote;
                    }
                  }
                  return result;
                }
              )
            );
          }
        } catch (error) {
          // 缓存更新失败不影响主流程，仅记录日志
          if (process.env.NODE_ENV === 'development') {
            console.error('Failed to update cache after note creation:', error);
          }
        }
      },
    }),

    getNote: builder.query<UpdateNoteType, { noteId: number }>({
      query: ({ noteId }) => ({
        url: NOTE_FETCH_URL,
        params: { noteId },
        method: HTTP_METHODS.GET,
      }),

      transformResponse: (response: { object: UpdateNoteType }) => {
        return response.object;
      },
      providesTags: (result) => [{ type: "Notes", id: result?.id }],
    }),

    updateNote: builder.mutation<UpdateNoteType, UpdateNoteType>({
      query: (noteData) => ({
        url: NOTE_UPDATE_URL,
        method: HTTP_METHODS.PUT,
        body: noteData,
      }),
      transformResponse: (response: { object: UpdateNoteType }) => {
        return response.object;
      },
      async onQueryStarted({ id, ...patch }, { dispatch, queryFulfilled }) {
        const patchResults = [
          dispatch(
            notesApi.util.updateQueryData("getAllNotes", undefined, (draft) => {
              return updateDraftNote(draft, id, patch);
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getArchiveNotes", undefined, (draft) => {
              return updateDraftNote(draft, id, patch);
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getTrashNotes", undefined, (draft) => {
              return updateDraftNote(draft, id, patch);
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getReminderNotes", undefined, (draft) => {
              return updateDraftNote(draft, id, patch);
            })
          ),
        ];
        try {
          await queryFulfilled;
          // 如果 reminder 字段被修改，需要额外处理提醒列表的增删
          if ('reminder' in patch) {
            if (patch.reminder) {
              // 添加了提醒：确保笔记在提醒列表中（invalidateTags 兜底）
              dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "REMINDER_LIST" }]));
            } else {
              // 移除了提醒：从提醒列表中移除该笔记
              dispatch(
                notesApi.util.updateQueryData("getReminderNotes", undefined, (draft) => {
                  draft.notes = draft.notes.filter((note) => note.id !== id);
                  delete draft.notesById[id];
                  return draft;
                })
              );
            }
          }
        } catch {
          patchResults.forEach((r) => r.undo());
        }
      },
    }),

    updatePin: builder.mutation<UpdateNoteType, { noteId: number }>({
      query: ({ noteId }) => ({
        url: NOTE_UPDATE_PIN_URL,
        method: HTTP_METHODS.PUT,
        params: { noteId },
      }),
      transformResponse: (response: { object: UpdateNoteType }) => {
        return response.object;
      },
      async onQueryStarted({ noteId }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          notesApi.util.updateQueryData("getAllNotes", undefined, (draft) => {
            return updatePinNote(draft, noteId);
          })
        );
        try {
          await queryFulfilled;
          // 置顶会重置 archived/trashed，需刷新归档和回收站列表
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "ARCHIVE_LIST" }, { type: "Notes", id: "TRASH_LIST" }]));
        } catch {
          patchResult.undo();
        }
      },
    }),

    updateArchive: builder.mutation<UpdateNoteType, { noteId: number }>({
      query: ({ noteId }) => ({
        url: NOTE_UPDATE_ARCHIVE_URL,
        method: HTTP_METHODS.PUT,
        params: { noteId },
      }),
      transformResponse: (response: { object: UpdateNoteType }) => {
        return response.object;
      },
      async onQueryStarted({ noteId }, { dispatch, queryFulfilled }) {
        // 乐观更新主列表
        const patchResult = dispatch(
          notesApi.util.updateQueryData("getAllNotes", undefined, (draft) => {
            return updateArchiveNote(draft, noteId);
          })
        );
        // 乐观更新归档列表：找到该笔记，切换 archived 状态
        const archivePatchResult = dispatch(
          notesApi.util.updateQueryData("getArchiveNotes", undefined, (draft) => {
            const noteInArchive = draft.notes.find((n) => n.id === noteId);
            if (noteInArchive) {
              // 笔记在归档列表中 → 取消归档，从归档列表移除
              draft.notes = draft.notes.filter((n) => n.id !== noteId);
              delete draft.notesById[noteId];
            }
            return draft;
          })
        );
        try {
          const { data: updatedNote } = await queryFulfilled;
          // 用服务器返回的真实数据更新归档列表
          if (updatedNote.archived) {
            // 刚归档：添加到归档列表
            dispatch(
              notesApi.util.updateQueryData("getArchiveNotes", undefined, (draft) => {
                if (!draft.notes.find((n) => n.id === updatedNote.id)) {
                  draft.notes.unshift(updatedNote);
                  draft.notesById[updatedNote.id] = updatedNote;
                }
                return draft;
              })
            );
          }
          // 刷新归档和回收站列表确保数据一致
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "ARCHIVE_LIST" }, { type: "Notes", id: "TRASH_LIST" }]));
          // 取消归档时刷新主列表，使笔记重新出现在笔记列表中
          if (!updatedNote.archived) {
            dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
          }
        } catch {
          patchResult.undo();
          archivePatchResult.undo();
        }
      },
    }),

    updateTrash: builder.mutation<UpdateNoteType, { noteId: number }>({
      query: ({ noteId }) => ({
        url: NOTE_UPDATE_TRASH_URL,
        method: HTTP_METHODS.PUT,
        params: { noteId },
      }),
      transformResponse: (response: { object: UpdateNoteType }) => {
        return response.object;
      },
      async onQueryStarted({ noteId }, { dispatch, queryFulfilled }) {
        // 乐观更新主列表
        const patchResult = dispatch(
          notesApi.util.updateQueryData("getAllNotes", undefined, (draft) => {
            return updateTrashNote(draft, noteId);
          })
        );
        // 乐观更新回收站列表
        const trashPatchResult = dispatch(
          notesApi.util.updateQueryData("getTrashNotes", undefined, (draft) => {
            const noteInTrash = draft.notes.find((n) => n.id === noteId);
            if (noteInTrash) {
              // 笔记在回收站中 → 恢复，从回收站移除
              draft.notes = draft.notes.filter((n) => n.id !== noteId);
              delete draft.notesById[noteId];
            }
            return draft;
          })
        );
        // 乐观更新归档列表：如果笔记在归档列表中被移到回收站
        const archivePatchResult = dispatch(
          notesApi.util.updateQueryData("getArchiveNotes", undefined, (draft) => {
            const noteInArchive = draft.notes.find((n) => n.id === noteId);
            if (noteInArchive) {
              draft.notes = draft.notes.filter((n) => n.id !== noteId);
              delete draft.notesById[noteId];
            }
            return draft;
          })
        );
        try {
          const { data: updatedNote } = await queryFulfilled;
          // 用服务器返回的真实数据更新回收站列表
          if (updatedNote.trashed) {
            // 刚删除：添加到回收站列表
            dispatch(
              notesApi.util.updateQueryData("getTrashNotes", undefined, (draft) => {
                if (!draft.notes.find((n) => n.id === updatedNote.id)) {
                  draft.notes.unshift(updatedNote);
                  draft.notesById[updatedNote.id] = updatedNote;
                }
                return draft;
              })
            );
          } else {
            // 恢复笔记：需刷新主列表和归档列表
            dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }, { type: "Notes", id: "ARCHIVE_LIST" }]));
          }
          // 刷新回收站列表确保数据一致
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "TRASH_LIST" }]));
        } catch {
          patchResult.undo();
          trashPatchResult.undo();
          archivePatchResult.undo();
        }
      },
    }),

    updateColor: builder.mutation<UpdateNoteType, UpdateColorType>({
      query: (noteData) => ({
        url: NOTE_UPDATE_COLOR_URL,
        method: HTTP_METHODS.PUT,
        body: noteData,
      }),
      transformResponse: (response: { object: UpdateNoteType }) => {
        return response.object;
      },
      async onQueryStarted({ noteId, color }, { dispatch, queryFulfilled }) {
        // 同时更新主列表、归档列表、回收站列表、提醒列表中的颜色
        const patchResults = [
          dispatch(
            notesApi.util.updateQueryData("getAllNotes", undefined, (draft) => {
              return updateColorNote(draft, noteId, color);
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getArchiveNotes", undefined, (draft) => {
              return updateColorNote(draft, noteId, color);
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getTrashNotes", undefined, (draft) => {
              return updateColorNote(draft, noteId, color);
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getReminderNotes", undefined, (draft) => {
              return updateColorNote(draft, noteId, color);
            })
          ),
        ];
        try {
          await queryFulfilled;
        } catch {
          patchResults.forEach((r) => r.undo());
        }
      },
    }),

    deleteNote: builder.mutation<boolean, { noteId: number }>({
      query: ({ noteId }) => ({
        url: NOTE_DELETE_URL,
        method: HTTP_METHODS.DELETE,
        params: { noteId },
      }),
      transformResponse: (response: { object: boolean }) => {
        return response.object;
      },
      async onQueryStarted({ noteId }, { dispatch, queryFulfilled }) {
        // 乐观更新：从所有缓存中移除
        const patchResults = [
          dispatch(
            notesApi.util.updateQueryData("getAllNotes", undefined, (draft) => {
              draft.notes = draft.notes.filter((note) => note.id !== noteId);
              delete draft.notesById[noteId];
              return draft;
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getTrashNotes", undefined, (draft) => {
              draft.notes = draft.notes.filter((note) => note.id !== noteId);
              delete draft.notesById[noteId];
              return draft;
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getArchiveNotes", undefined, (draft) => {
              draft.notes = draft.notes.filter((note) => note.id !== noteId);
              delete draft.notesById[noteId];
              return draft;
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getReminderNotes", undefined, (draft) => {
              draft.notes = draft.notes.filter((note) => note.id !== noteId);
              delete draft.notesById[noteId];
              return draft;
            })
          ),
        ];
        try {
          await queryFulfilled;
          // 刷新回收站列表确保数据一致
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "TRASH_LIST" }]));
        } catch {
          patchResults.forEach((r) => r.undo());
        }
      },
    }),

    moveNoteToFolder: builder.mutation<UpdateNoteType, { noteId: number; folderId?: number }>({
      query: ({ noteId, folderId }) => ({
        url: `/${noteId}/folder`,
        method: HTTP_METHODS.PUT,
        params: { folderId },
      }),
      transformResponse: (response: { object: UpdateNoteType }) => {
        return response.object;
      },
      async onQueryStarted({ noteId, folderId }, { dispatch, queryFulfilled }) {
        const patchResults = [
          dispatch(
            notesApi.util.updateQueryData("getAllNotes", undefined, (draft) => {
              const note = draft.notes.find((n) => n.id === noteId);
              if (note) note.folderId = folderId;
              const noteById = draft.notesById[noteId];
              if (noteById) noteById.folderId = folderId;
              return draft;
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getArchiveNotes", undefined, (draft) => {
              const note = draft.notes.find((n) => n.id === noteId);
              if (note) note.folderId = folderId;
              const noteById = draft.notesById[noteId];
              if (noteById) noteById.folderId = folderId;
              return draft;
            })
          ),
          dispatch(
            notesApi.util.updateQueryData("getTrashNotes", undefined, (draft) => {
              const note = draft.notes.find((n) => n.id === noteId);
              if (note) note.folderId = folderId;
              const noteById = draft.notesById[noteId];
              if (noteById) noteById.folderId = folderId;
              return draft;
            })
          ),
        ];
        try {
          await queryFulfilled;
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "FOLDER_LIST" }]));
        } catch {
          patchResults.forEach((r) => r.undo());
        }
      },
    }),
  }),
});

export const {
  useLazyGetAllNotesQuery,
  useLazyFetchNotesByLabelsQuery,
  useLazyGetNotesByFolderQuery,
  useGetTrashNotesQuery,
  useLazyGetTrashNotesQuery,
  useGetArchiveNotesQuery,
  useLazyGetArchiveNotesQuery,
  useGetReminderNotesQuery,
  useLazyGetReminderNotesQuery,
  useCreateNoteMutation,
  useLazyGetNoteQuery,
  useUpdateNoteMutation,
  useUpdatePinMutation,
  useUpdateArchiveMutation,
  useUpdateTrashMutation,
  useUpdateColorMutation,
  useDeleteNoteMutation,
  useMoveNoteToFolderMutation,
} = notesApi;
