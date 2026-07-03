import {
  useCreateNoteMutation,
  useDeleteNoteMutation,
  useLazyGetNoteQuery,
  useUpdateArchiveMutation,
  useUpdateColorMutation,
  useUpdateNoteMutation,
  useUpdatePinMutation,
  useUpdateTrashMutation,
  notesApi,
} from "api/notesApi";
import { useUploadImageMutation } from "api/imagesApi";
import { DateTime } from "luxon";
import { NoteCardPropsType, UpdateColorType, UpdateNoteType } from "notetypes";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { NoteCardType } from "utility/miscsUtils";
import { resetCollaboratorArray } from "../redux/users/usersSlice";
import useCardTypeActive from "./useCardTypeActive";
import useColor from "./useColor";
import zhCN from "i18n/zh-CN";
import { useErrorHandler } from "./useErrorHandler";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

const useNoteCard = ({ noteCardValues }: NoteCardPropsType) => {
  const dispatch = useDispatch<AppDispatch>();
  const { handleQueryError } = useErrorHandler();
  const [loading, setLoading] = useState(true);
  const [isListNote, setIsListNote] = useState<boolean>(false);
  const [isUpdateCardActive, setIsUpdateCardActive] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [noteData, setNoteData] = useState<UpdateNoteType>(
    {} as UpdateNoteType
  );
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [updateNote] = useUpdateNoteMutation();
  const [updatePin] = useUpdatePinMutation();
  const [updateArchive] = useUpdateArchiveMutation();
  const [updateTrash] = useUpdateTrashMutation();
  const [getNote] = useLazyGetNoteQuery();

  const [updateColor] = useUpdateColorMutation();
  const [deleteNote] = useDeleteNoteMutation();
  const [createNote] = useCreateNoteMutation();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const colorPaletteRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const iconsRef = useRef<HTMLDivElement>(null);
  const pinIconRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  // 跟踪"已提交给后端"的状态基准，用于判断关闭时是否需要再次 updateNote
  // 避免：专用 mutation 已发请求，关闭时 checkForChange 仍为 true 导致重复请求
  const committedNoteRef = useRef<UpdateNoteType>(noteCardValues);
  // 跟踪是否已从后端获取完整笔记数据（列表接口不返回 images/listItems，但已包含 labelSet/collaboratorList）
  const hasFullDataRef = useRef<boolean>(false);
  const [uploadImage, { isLoading: imageUploading }] = useUploadImageMutation();
  const [imageError, setImageError] = useState<string | null>(null);
  const loggedInUserData = useSelector(
    (state: RootState) => state.auth.authUserData
  );
  const [isOpenMoreTooltip, setIsOpenMoreTooltip] = useState(false);
  const [reminderAnchorEl, setReminderAnchorEl] = useState<HTMLElement | null>(null);
  // 修复 BUG-FE-08：使用 React state 控制调色板可见性，替代直接操作 DOM classList
  const [isColorPaletteOpen, setIsColorPaletteOpen] = useState<boolean>(false);
  const activeMenu = useSelector((state: RootState) => state.menus.activeMenu);
  const { activeCard, changeActiveCard } = useCardTypeActive();

  useEffect(() => {
    // 仅在用户未编辑时同步缓存数据，避免覆盖本地编辑
    if (!isEditing) {
      setNoteData(noteCardValues);
      // 缓存更新（乐观更新或 refetch）时，同步已提交基准
      committedNoteRef.current = noteCardValues;
    } else {
      // 即使正在编辑，也同步由外部操作（如添加/移除协作者或标签）引起的协作性字段变更
      setNoteData((prev) => ({
        ...prev,
        collaboratorList: noteCardValues?.collaboratorList ?? prev.collaboratorList,
        labelSet: noteCardValues?.labelSet ?? prev.labelSet,
      }));
    }
    // 列表 API 现在直接返回 listItems，无需额外获取
    setIsListNote(noteCardValues?.listItems?.length > 0 || noteCardValues?.hasListItems === true);
    setLoading(false);
  }, [noteCardValues, isEditing]);

  const {
    isOpenColorTooltip,
    handleColorTooltipClose,
    handleColorTooltipOpen,
  } = useColor();

  // 归档笔记只读标志（提前定义，供后续回调引用）
  const isArchived = noteData?.archived === true;

  const handleNoteSubmit = (event: FormEvent<HTMLFormElement>, options?: { closeAfterSave?: boolean }) => {
    event.preventDefault();
    if (isSubmitting) return; // 防止重复提交
    const shouldClose = options?.closeAfterSave !== false; // 默认关闭，传 false 则不关闭
    // 归档笔记禁止保存任何修改，直接关闭
    if (isArchived) {
      dispatch(resetCollaboratorArray());
      setIsUpdateCardActive(false);
      return;
    }

    if (checkForChange()) {
      setIsSubmitting(true);
      // 修复 LIST-05：过滤空列表项，与创建笔记逻辑保持一致
      let filteredNoteData = {
        ...noteData,
        listItems: (noteData.listItems || []).filter(item => item.content.trim() !== ""),
      };
      // 如果没有完整数据保护（images/listItems 未从详情接口获取），
      // 保留列表接口已有的 labelSet/collaboratorList，仅 images/listItems 用缓存值
      if (!hasFullDataRef.current) {
        const base = committedNoteRef.current;
        filteredNoteData = {
          ...filteredNoteData,
          images: base?.images || [],
          listItems: base?.listItems || [],
        };
      }
      updateNote(filteredNoteData)
        .unwrap()
        .then(() => {
          // 已通过 updateNote 提交，同步基准，避免后续 handleNoteCardClose 重复请求
          committedNoteRef.current = filteredNoteData;
          setNoteData(filteredNoteData);
          setIsEditing(false);
          // 修复 BUG-FE-04：仅在更新成功后才关闭卡片，避免失败时丢失用户编辑
          dispatch(resetCollaboratorArray());
          if (shouldClose) {
            handleNoteCardClose();
          }
        })
        .catch((error) => {
          handleQueryError(error);
          // 笔记不存在时刷新列表并关闭卡片
          if (error?.status === 404) {
            dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
            setIsUpdateCardActive(false);
          }
          // 其他错误保持卡片打开，用户可重试
        })
        .finally(() => {
          setIsSubmitting(false);
        });
    } else {
      // 没有变更，直接关闭
      dispatch(resetCollaboratorArray());
      handleNoteCardClose();
    }
  };

  const checkForChange = useCallback((): boolean => {
    // 对比"已提交基准"而非原始 noteCardValues，使专用 mutation 处理过的字段
    // 不再触发关闭时的重复 updateNote
    const base = committedNoteRef.current;
    const listItemsChanged =
      JSON.stringify(base?.listItems || []) !== JSON.stringify(noteData.listItems || []);
    const imagesChanged =
      JSON.stringify(base?.images || []) !== JSON.stringify(noteData.images || []);
    // 修复 BUG-FE-07：补充 labelSet、collaboratorList、color、archived、trashed 的比较，
    // 避免这些字段变更后关闭卡片时不触发保存
    const labelSetChanged =
      JSON.stringify(base?.labelSet || []) !== JSON.stringify(noteData.labelSet || []);
    const collaboratorListChanged =
      JSON.stringify(base?.collaboratorList || []) !== JSON.stringify(noteData.collaboratorList || []);
    return (
      base?.title !== noteData.title ||
      base?.content !== noteData.content ||
      base?.pinned !== noteData.pinned ||
      base?.reminder !== noteData.reminder ||
      base?.color !== noteData.color ||
      base?.archived !== noteData.archived ||
      base?.trashed !== noteData.trashed ||
      base?.folderId !== noteData.folderId ||
      listItemsChanged ||
      imagesChanged ||
      labelSetChanged ||
      collaboratorListChanged
    );
  }, [noteData.title, noteData.content, noteData.pinned, noteData.reminder, noteData.color, noteData.archived, noteData.trashed, noteData.folderId, noteData.listItems, noteData.images, noteData.labelSet, noteData.collaboratorList]);

  const getEditedDate = useCallback(() => {
    const updatedDate = DateTime.fromISO(noteData?.updatedAt);
    const now = DateTime.local();

    if (updatedDate.hasSame(now, "day")) {
      return `${zhCN.date.today} ${updatedDate.toFormat("HH:mm")}`;
    } else if (updatedDate.hasSame(now.minus({ days: 1 }), "day")) {
      return `${zhCN.date.yesterday} ${updatedDate.toFormat("HH:mm")}`;
    } else {
      return updatedDate.toFormat(zhCN.date.format);
    }
  }, [noteData?.updatedAt]);

  const handleChange = useCallback(
    (event: { target: { name: string; value: string | boolean | number | string[] | null } }) => {
      const { name, value } = event.target;
      setIsEditing(true);
      setNoteData((prevValues) => ({
        ...prevValues,
        [name]: value,
      }));
    },
    []
  );

  const handleNoteCardClick = useCallback(() => {
    // 打开编辑 Modal 前，先从后端获取完整的笔记数据
    // 列表接口不返回 images/listItems（懒加载优化），但已包含 labelSet/collaboratorList
    hasFullDataRef.current = false;
    // 修复 BUG-FE-11：仅在获取成功时才打开 Modal，失败时显示错误提示而不打开空弹窗
    getNote({ noteId: noteCardValues.id })
      .unwrap()
      .then((fullNote) => {
        // 如果详情接口未返回图片/待办项，回退到列表数据已有值（列表接口可能已包含 images/listItems）
        const mergedNote = {
          ...fullNote,
          images: fullNote.images?.length ? fullNote.images : (noteCardValues.images || []),
          listItems: fullNote.listItems?.length ? fullNote.listItems : (noteCardValues.listItems || []),
        };
        setNoteData(mergedNote);
        committedNoteRef.current = mergedNote;
        setIsListNote(mergedNote.listItems?.length > 0);
        hasFullDataRef.current = true;
        // 获取成功后才打开 Modal
        setIsUpdateCardActive(true);
        changeActiveCard(NoteCardType.NOTE);
      })
      .catch((error) => {
        // 降级：使用列表缓存数据，标记为不完整
        hasFullDataRef.current = false;
        const status = error?.status || error?.originalStatus;
        
        if (status === 404) {
          // 笔记不存在：从 Redux 缓存移除，不打开编辑弹窗
          setFetchError("该笔记不存在或已被删除");
          handleQueryError(error, { customMessage: "该笔记不存在或已被删除" });
          dispatch(notesApi.util.updateQueryData("getAllNotes", undefined, (draft) => {
            draft.notes = draft.notes.filter((n) => n.id !== noteCardValues.id);
            delete draft.notesById[noteCardValues.id];
            return draft;
          }));
        } else if (status === 401 || status === 403) {
          setFetchError("无权访问该笔记");
          handleQueryError(error, { customMessage: "无权访问该笔记" });
        } else {
          setFetchError("加载笔记数据失败，请稍后重试");
          handleQueryError(error);
        }
        // 所有错误情况都不打开 Modal
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changeActiveCard, dispatch, getNote, noteCardValues.id, handleQueryError]);

  const handleNoteCardClose = useCallback(() => {
    if (isSubmitting) return; // 防止重复提交
    // 归档笔记禁止保存任何修改，直接关闭
    if (isArchived) {
      setIsUpdateCardActive(false);
      changeActiveCard(NoteCardType.NOTE);
      return;
    }

    // 如果没有获取完整数据，仅提交 title/content/pinned/reminder 等基本字段
    // 避免 images/listItems/labelSet/collaboratorList 为空数组覆盖后端真实数据
    if (checkForChange()) {
      setIsSubmitting(true);
      // 修复 LIST-05：过滤空列表项，与创建笔记逻辑保持一致
      let filteredNoteData = {
        ...noteData,
        listItems: (noteData.listItems || []).filter(item => item.content.trim() !== ""),
      };
      // 如果没有完整数据保护（images/listItems 未从详情接口获取），
      // 保留列表接口已有的 labelSet/collaboratorList，仅 images/listItems 用缓存值
      if (!hasFullDataRef.current) {
        const base = committedNoteRef.current;
        filteredNoteData = {
          ...filteredNoteData,
          images: base?.images || [],
          listItems: base?.listItems || [],
        };
      }
      updateNote(filteredNoteData)
        .unwrap()
        .then(() => {
          committedNoteRef.current = filteredNoteData;
        })
        .catch((error) => {
          handleQueryError(error);
          // 笔记不存在时刷新列表
          if (error?.status === 404) {
            dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
          }
        })
        .finally(() => {
          setIsSubmitting(false);
        });
    }
    setIsUpdateCardActive(false);
    setIsEditing(false);
    changeActiveCard(NoteCardType.NOTE);
  }, [changeActiveCard, checkForChange, noteData, updateNote, isSubmitting, dispatch, isArchived, handleQueryError]);

  const handleMoreTooltipClose = () => {
    setIsOpenMoreTooltip(false);
  };

  const handleMoreTooltipOpen = () => {
    setIsOpenMoreTooltip(true);
  };

  const onPinClick = useCallback(() => {
    if (isSubmitting) return; // 防止重复提交
    // 归档笔记不允许置顶（需先取消归档）
    if (isArchived) return;
    
    const newPinned = !noteData.pinned;
    setIsSubmitting(true);
    setNoteData((prevValues) => ({
      ...prevValues,
      pinned: newPinned,
    }));
    updatePin({ noteId: noteData.id })
      .unwrap()
      .then(() => {
        // 专用 mutation 已处理 pinned，同步基准避免关闭时重复 updateNote
        committedNoteRef.current = {
          ...committedNoteRef.current,
          pinned: newPinned,
        };
      })
      .catch((error) => {
        handleQueryError(error);
        // 回滚状态
        setNoteData((prevValues) => ({
          ...prevValues,
          pinned: !newPinned,
        }));
        // 笔记不存在时刷新列表并关闭卡片
        if (error?.status === 404) {
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
          setIsUpdateCardActive(false);
        }
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }, [noteData, updatePin, isSubmitting, dispatch, isArchived, handleQueryError]);

  const onModalPinClick = useCallback(() => {
    // 归档笔记禁止置顶操作
    if (isArchived) return;
    setNoteData((prevValues) => ({
      ...prevValues,
      pinned: !prevValues.pinned,
    }));
  }, [isArchived]);

  const onCollaboratorClick = () => {
    setIsUpdateCardActive(true);
    changeActiveCard(NoteCardType.COLLABORATOR);
  };

  const onReminderClick = (event?: React.MouseEvent<HTMLElement>) => {
    if (event) {
      setReminderAnchorEl(event.currentTarget);
    }
  };

  const handleReminderClose = useCallback(() => {
    setReminderAnchorEl(null);
  }, []);

  const handleReminderSelect = useCallback((reminder: string) => {
    if (isSubmitting) return; // 防止重复提交
    // 归档笔记禁止修改提醒
    if (isArchived) {
      handleReminderClose();
      return;
    }
    // 修复 REMIND-04：空字符串转 null，后端 LocalDateTime 无法反序列化空字符串
    const reminderValue = reminder && reminder.trim() !== "" ? reminder : null;
    const updatedNote = { ...noteData, reminder: reminderValue };
    setIsSubmitting(true);
    setNoteData(updatedNote);
    updateNote(updatedNote)
      .unwrap()
      .then(() => {
        // 已通过 updateNote 提交，同步基准避免关闭时重复请求
        committedNoteRef.current = updatedNote;
      })
      .catch((error) => {
        handleQueryError(error);
        // 回滚状态
        setNoteData((prevValues) => ({
          ...prevValues,
          reminder: noteData.reminder,
        }));
        // 笔记不存在时刷新列表并关闭卡片
        if (error?.status === 404) {
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
          setIsUpdateCardActive(false);
        }
      })
      .finally(() => {
        setIsSubmitting(false);
      });
    handleReminderClose();
  }, [noteData, updateNote, handleReminderClose, isSubmitting, dispatch, isArchived, handleQueryError]);

  const onArchiveClick = useCallback(() => {
    if (isSubmitting) return; // 防止重复提交
    
    const newArchived = !noteData.archived;
    setIsSubmitting(true);
    setNoteData((prevValues) => ({
      ...prevValues,
      pinned: false,
      trashed: false,
      archived: newArchived,
    }));
    updateArchive({ noteId: noteData.id })
      .unwrap()
      .then(() => {
        // 专用 mutation 已处理，同步基准避免关闭时重复 updateNote
        committedNoteRef.current = {
          ...committedNoteRef.current,
          pinned: false,
          trashed: false,
          archived: newArchived,
        };
        // 取消归档后自动关闭卡片，笔记将从归档列表移除
        if (!newArchived) {
          setIsUpdateCardActive(false);
        }
      })
      .catch((error) => {
        handleQueryError(error);
        // 回滚状态
        setNoteData((prevValues) => ({
          ...prevValues,
          pinned: false,
          trashed: false,
          archived: !newArchived,
        }));
        // 笔记不存在时刷新列表并关闭卡片
        if (error?.status === 404) {
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }, { type: "Notes", id: "ARCHIVE_LIST" }]));
          setIsUpdateCardActive(false);
        }
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }, [noteData, updateArchive, isSubmitting, dispatch, handleQueryError]);

  const onDeleteClick = useCallback(() => {
    if (isSubmitting) return; // 防止重复提交
    // 归档笔记禁止删除/移入回收站（需先取消归档）
    if (isArchived) return;
    
    const newTrashed = !noteData.trashed;
    setIsSubmitting(true);
    setNoteData((prevValues) => ({
      ...prevValues,
      pinned: false,
      archived: false,
      trashed: newTrashed,
    }));
    updateTrash({ noteId: noteData.id })
      .unwrap()
      .then(() => {
        // 专用 mutation 已处理，同步基准避免关闭时重复 updateNote
        committedNoteRef.current = {
          ...committedNoteRef.current,
          pinned: false,
          archived: false,
          trashed: newTrashed,
        };
      })
      .catch((error) => {
        handleQueryError(error);
        // 回滚状态
        setNoteData((prevValues) => ({
          ...prevValues,
          pinned: false,
          archived: false,
          trashed: !newTrashed,
        }));
        // 笔记不存在时刷新列表并关闭卡片
        if (error?.status === 404) {
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }, { type: "Notes", id: "TRASH_LIST" }]));
          setIsUpdateCardActive(false);
        }
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }, [noteData, updateTrash, isSubmitting, dispatch, isArchived, handleQueryError]);

  const onPermanentDeleteClick = useCallback(() => {
    if (isSubmitting) return; // 防止重复提交
    // 归档笔记禁止永久删除
    if (isArchived) return;
    
    setIsSubmitting(true);
    deleteNote({ noteId: noteData.id })
      .unwrap()
      .then(() => {
        setIsUpdateCardActive(false);
      })
      .catch((error) => {
        handleQueryError(error);
        // 笔记不存在时刷新列表并关闭卡片
        if (error?.status === 404) {
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }, { type: "Notes", id: "TRASH_LIST" }]));
          setIsUpdateCardActive(false);
        }
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }, [noteData.id, deleteNote, isSubmitting, dispatch, isArchived, handleQueryError]);

  const onMoreClick = () => {
    handleMoreTooltipClose();
  };

  const [copySuccess, setCopySuccess] = useState(false);

  const onCopyNote = useCallback(() => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const copyData = {
      title: noteData.title ? `${noteData.title}(副本)` : "(副本)",
      content: noteData.content,
      images: noteData.images || [],
      trashed: false,
      archived: false,
      pinned: false,
      color: noteData.color,
      reminder: noteData.reminder,
      createdAt: null,
      updatedAt: null,
      listItems: (noteData.listItems || []).map((item) => ({
        content: item.content,
        done: item.done,
        orderIndex: item.orderIndex,
        createdAt: null,
        updatedAt: null,
      })),
      labelSet: noteData.labelSet || [],
      collaboratorList: noteData.collaboratorList || [],
    };
    createNote(copyData)
      .unwrap()
      .then(() => {
        setCopySuccess(true);
        // 成功时可以显示成功提示
        dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
      })
      .catch((error) => {
        handleQueryError(error, { customMessage: "复制失败" });
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }, [noteData, createNote, isSubmitting, dispatch, handleQueryError]);

  const onLabelRemoveClick = useCallback((id: number) => {
    // 修复 BUG-FE-01：实现标签移除逻辑（之前为空函数）
    if (isSubmitting) return;
    // 归档笔记禁止移除标签
    if (isArchived) return;
    const currentLabels = noteData.labelSet || [];
    const updatedLabels = currentLabels.filter((label) => label.id !== id);
    const updatedNote = { ...noteData, labelSet: updatedLabels };
    setIsSubmitting(true);
    setNoteData(updatedNote);
    updateNote(updatedNote)
      .unwrap()
      .then(() => {
        committedNoteRef.current = updatedNote;
      })
      .catch((error) => {
        handleQueryError(error);
        // 回滚状态
        setNoteData((prevValues) => ({
          ...prevValues,
          labelSet: currentLabels,
        }));
        if (error?.status === 404) {
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
          setIsUpdateCardActive(false);
        }
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }, [noteData, updateNote, isSubmitting, dispatch, isArchived, handleQueryError]);

  const onImageClick = () => {
    imageInputRef.current?.click();
  };

  const onImageAddClick = useCallback(() => {
    imageInputRef.current?.click();
  }, []);

  const onImageChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files || files.length === 0) return;
      // 归档笔记禁止上传图片
      if (isArchived) return;

      setImageError(null);

      const fileArray = Array.from(files);

      // 并行上传所有图片，限制并发数为 3
      const CONCURRENCY_LIMIT = 3;
      const results: { file: File; imageUrl: string | null }[] = [];

      for (let i = 0; i < fileArray.length; i += CONCURRENCY_LIMIT) {
        const batch = fileArray.slice(i, i + CONCURRENCY_LIMIT);
        const batchResults = await Promise.all(
          batch.map(async (file) => {
            // 前端文件类型校验
            if (!file.type.startsWith("image/")) {
              setImageError(`"${file.name}" 不是图片文件，仅支持图片格式`);
              return { file, imageUrl: null };
            }

            // 前端文件大小校验
            if (file.size > MAX_IMAGE_SIZE) {
              setImageError(`"${file.name}" 超过10MB大小限制`);
              return { file, imageUrl: null };
            }

            try {
              const imageUrl = await uploadImage(file).unwrap();
              return { file, imageUrl };
            } catch (error) {
              handleQueryError(error, { customMessage: `"${file.name}" 上传失败` });
              setImageError(`"${file.name}" 上传失败，请重试`);
              return { file, imageUrl: null };
            }
          })
        );
        results.push(...batchResults);
      }

      // 将成功上传的图片按顺序添加到笔记数据中
      const successfulUrls = results
        .filter((r): r is { file: File; imageUrl: string } => r.imageUrl !== null)
        .map((r) => r.imageUrl);

      if (successfulUrls.length > 0) {
        setNoteData((prevValues) => ({
          ...prevValues,
          images: [...(prevValues.images || []), ...successfulUrls],
        }));
      }

      if (imageInputRef.current) {
        imageInputRef.current.value = "";
      }
    },
    [uploadImage, isArchived, handleQueryError]
  );

  const onImageRemove = useCallback((index: number) => {
    // 归档笔记禁止删除图片
    if (isArchived) return;
    setNoteData((prevValues) => ({
      ...prevValues,
      images: (prevValues.images || []).filter((_, i) => i !== index),
    }));
  }, [isArchived]);

  const onLabelAddIconClick = () => {
    setIsUpdateCardActive(true);
    changeActiveCard(NoteCardType.LABEL);
  };

  const onCheckboxIconClick = () => {
    // 归档笔记禁止切换列表/文本模式
    if (isArchived) return;
    setIsListNote((prev) => {
      const next = !prev;
      if (next) {
        // 切换到列表模式：保留文本内容，添加空待办项（如果没有）
        setNoteData((prevValues) => ({
          ...prevValues,
          listItems:
            prevValues.listItems && prevValues.listItems.length > 0
              ? prevValues.listItems
              : [{ content: "", done: false, orderIndex: 0, createdAt: null, updatedAt: null }],
        }));
      } else {
        // 切换回文本模式：保留文本内容，清除待办事项
        setNoteData((prevValues) => ({
          ...prevValues,
          listItems: [],
        }));
      }
      return next;
    });
  };

  const onAddListItem = useCallback(() => {
    // 归档笔记禁止添加列表项
    if (isArchived) return;
    setNoteData((prevValues) => ({
      ...prevValues,
      listItems: [
        ...(prevValues.listItems || []),
        { content: "", done: false, orderIndex: (prevValues.listItems || []).length, createdAt: null, updatedAt: null },
      ],
    }));
  }, [isArchived]);

  const onRemoveListItem = useCallback((index: number) => {
    // 归档笔记禁止删除列表项
    if (isArchived) return;
    setNoteData((prevValues) => ({
      ...prevValues,
      listItems: (prevValues.listItems || [])
        .filter((_, i) => i !== index)
        .map((item, i) => ({ ...item, orderIndex: i })),
    }));
  }, [isArchived]);

  const onToggleListItem = useCallback((index: number) => {
    // 归档笔记禁止切换列表项状态
    if (isArchived) return;
    setNoteData((prevValues) => ({
      ...prevValues,
      listItems: (prevValues.listItems || []).map((item, i) =>
        i === index ? { ...item, done: !item.done } : item
      ),
    }));
  }, [isArchived]);

  // 优化 LIST-02：卡片视图中切换列表项状态并立即更新到服务器
  const onToggleListItemAndUpdate = useCallback((index: number) => {
    if (isSubmitting) return; // 防止重复提交
    // 归档笔记禁止切换列表项状态
    if (isArchived) return;
    const newListItems = (noteData.listItems || []).map((item, i) =>
      i === index ? { ...item, done: !item.done } : item
    );
    const updatedNote = { ...noteData, listItems: newListItems };
    setIsSubmitting(true);
    setNoteData(updatedNote);
    updateNote(updatedNote)
      .unwrap()
      .then(() => {
        committedNoteRef.current = updatedNote;
      })
      .catch((error) => {
        handleQueryError(error);
        // 回滚状态
        setNoteData((prevValues) => ({
          ...prevValues,
          listItems: noteData.listItems,
        }));
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }, [noteData, updateNote, isSubmitting, isArchived, handleQueryError]);

  const onChangeListItem = useCallback((index: number, content: string) => {
    // 归档笔记禁止修改列表项内容
    if (isArchived) return;
    setNoteData((prevValues) => ({
      ...prevValues,
      listItems: (prevValues.listItems || []).map((item, i) =>
        i === index ? { ...item, content } : item
      ),
    }));
  }, [isArchived]);

  const changeColorClick = useCallback(
    (color: string) => {
      if (isSubmitting) return; // 防止重复提交
      // 归档笔记禁止更改颜色
      if (isArchived) return;
      
      const colorDetails: UpdateColorType = {
        noteId: noteData.id,
        color: color,
      };
      setIsSubmitting(true);
      setNoteData((prevValues) => ({
        ...prevValues,
        color,
      }));
      updateColor(colorDetails)
        .unwrap()
        .then(() => {
          // 专用 mutation 已处理 color，同步基准
          committedNoteRef.current = {
            ...committedNoteRef.current,
            color,
          };
        })
        .catch((error) => {
          handleQueryError(error);
          // 回滚状态
          setNoteData((prevValues) => ({
            ...prevValues,
            color: noteData.color,
          }));
          // 笔记不存在时刷新列表并关闭卡片
          if (error?.status === 404) {
            dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
            setIsUpdateCardActive(false);
          }
        })
        .finally(() => {
          setIsSubmitting(false);
        });
    },
    [noteData, updateColor, isSubmitting, dispatch, isArchived, handleQueryError]
  );

  const toggleColorPalette = () => {
    // 修复 BUG-FE-08：通过 React state 控制可见性，避免直接操作 DOM
    setIsColorPaletteOpen((prev) => !prev);
    handleColorTooltipClose();
  };

  const handleAddLabel = useCallback(() => {
    setIsUpdateCardActive(true);
    changeActiveCard(NoteCardType.LABEL);
  }, [changeActiveCard]);

  // 修复 BUG-FE-08：通过 useEffect 将 state 同步到 DOM class，
  // 保持与现有 CSS（.show）兼容，同时以 React state 为单一数据源
  useEffect(() => {
    const palette = colorPaletteRef.current;
    if (!palette) return;
    if (isColorPaletteOpen) {
      palette.classList.add("show");
    } else {
      palette.classList.remove("show");
    }
  }, [isColorPaletteOpen, colorPaletteRef]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      const palette = colorPaletteRef.current;
      const isClickInsidePalette = palette?.contains(target);
      if (!isClickInsidePalette && isColorPaletteOpen) {
        // 修复 BUG-FE-08：通过 state 关闭，而非直接操作 DOM
        setIsColorPaletteOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [colorPaletteRef, isColorPaletteOpen]);

  useEffect(() => {
    function handleClickInsideNote(event: MouseEvent) {
      // 仅响应左键点击（event.button === 0），右键点击不触发打开笔记
      if (event.button !== 0) {
        return;
      }
      
      const target = event.target as HTMLElement;
      // 排除图片区域点击（由 ImagePreview 自行处理灯箱，不触发编辑弹窗）
      if (target.closest("[data-image-preview]") || target.tagName === "IMG") {
        return;
      }
      const palette = colorPaletteRef.current;
      const isClickInsidePalette = palette?.contains(target);
      const iconsRefCurrent = iconsRef.current;
      const isIconsDivClicked = iconsRefCurrent?.contains(target);
      const pinIconRefCurrent = pinIconRef.current;
      const pinIconDivClicked = pinIconRefCurrent?.contains(target);
      const noteRefCurrent = noteRef.current;
      const isNoteRefDivClicked = noteRefCurrent?.contains(target);

      if (
        !isIconsDivClicked &&
        !pinIconDivClicked &&
        !isClickInsidePalette &&
        isNoteRefDivClicked
      ) {
        handleNoteCardClick();
      }
    }
    document.addEventListener("mousedown", handleClickInsideNote);
    return () => {
      document.removeEventListener("mousedown", handleClickInsideNote);
    };
  }, [colorPaletteRef, handleNoteCardClick]);

  return {
    loading,
    isSubmitting,
    activeCard,
    changeActiveCard,
    noteRef,
    onLabelRemoveClick,
    noteData,
    isArchived,
    loggedInUserData,
    onModalPinClick,
    iconsRef,
    pinIconRef,
    onCheckboxIconClick,
    isListNote,
    onAddListItem,
    onRemoveListItem,
    onToggleListItem,
    onToggleListItemAndUpdate,
    onChangeListItem,
    onLabelAddIconClick,
    handleChange,
    handleNoteSubmit,
    isUpdateCardActive,
    handleNoteCardClose,
    handleNoteCardClick,
    activeMenu,
    changeColorClick,
    onDeleteClick,
    onPermanentDeleteClick,
    colorPaletteRef,
    onPinClick,
    onCollaboratorClick,
    onReminderClick,
    reminderAnchorEl,
    handleReminderClose,
    handleReminderSelect,
    onArchiveClick,
    onMoreClick,
    onCopyNote,
    copySuccess,
    setCopySuccess,
    onImageClick,
    toggleColorPalette,
    handleColorTooltipClose,
    handleColorTooltipOpen,
    handleMoreTooltipClose,
    handleMoreTooltipOpen,
    isOpenColorTooltip,
    isOpenMoreTooltip,
    checkForChange,
    getEditedDate,
    handleAddLabel,
    imageInputRef,
    onImageAddClick,
    onImageChange,
    onImageRemove,
    imageUploading,
    imageError,
    fetchError,
  };
};

export default useNoteCard;
