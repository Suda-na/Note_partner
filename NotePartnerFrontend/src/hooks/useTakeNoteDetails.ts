import { useCreateNoteMutation } from "api/notesApi";
import { CreateNoteType, TakeNoteDetailsPropsType } from "notetypes";
import { FormEvent, RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { NoteCardType } from "utility/miscsUtils";
import { useCreateNote } from "../contexts/hooks/useCreateNote";
import { useToast } from "../contexts/ToastContext";
import {
  resetCollaboratorArray,
  setCollaboratorError,
} from "../redux/users/usersSlice";
import useAutoResizeTextArea from "./useAutoResizeTextArea";

const useTakeNoteDetails = ({
  toggleTakeNoteActive,
  changeActiveCard,
}: TakeNoteDetailsPropsType, templateDialogRef?: RefObject<HTMLElement>) => {
  const dispatch = useDispatch<AppDispatch>();
  const colorPaletteRef = useRef<HTMLDivElement>(null);
  const takeNoteDetailsRef = useRef<HTMLDivElement>(null);
  const createNoteContext = useCreateNote();

  const [createNote] = useCreateNoteMutation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { error: showErrorToast } = useToast();
  const collaboratorArray = useSelector(
    (state: RootState) => state.users.collaboratorArray
  );

  // 用 ref 保存最新值，使 mousedown 监听器只注册一次，
  // 避免每次按键（noteData 变化）都移除并重新添加监听器
  const noteDataRef = useRef(createNoteContext.noteData);
  const collaboratorArrayRef = useRef(collaboratorArray);
  const reminderAnchorRef = useRef(createNoteContext.reminderAnchorEl);
  useEffect(() => {
    noteDataRef.current = createNoteContext.noteData;
  }, [createNoteContext.noteData]);
  useEffect(() => {
    collaboratorArrayRef.current = collaboratorArray;
  }, [collaboratorArray]);
  useEffect(() => {
    reminderAnchorRef.current = createNoteContext.reminderAnchorEl;
  }, [createNoteContext.reminderAnchorEl]);

  const labelArray = useSelector((state: RootState) => state.labels.labelArray);

  const { textareaRef, handleContentChange } = useAutoResizeTextArea(
    createNoteContext.handleChange
  );

  const onPinClick = () => {
    createNoteContext.onPinClick();
  };

  const onArchiveClick = (
    event: React.MouseEvent<HTMLButtonElement, MouseEvent>
  ) => {
    event.preventDefault();
    if (isSubmitting) return; // 防止重复提交
    const updatedNote: CreateNoteType = {
      ...createNoteContext.noteData,
      archived: true,
    };
    dispatchCreatedNote(updatedNote);
  };

  const handleNoteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return; // 防止重复提交
    const updatedNote: CreateNoteType = {
      ...createNoteContext.noteData,
      collaboratorList: collaboratorArray,
      labelSet: labelArray,
      listItems: createNoteContext.noteData.listItems.filter(item => item.content.trim() !== ""),
    };
    dispatchCreatedNote(updatedNote);
  };

  const dispatchCreatedNote = useCallback(
    (updatedNote: CreateNoteType) => {
      if (isSubmitting) return; // 防止重复提交
      // 只提交有实际内容的笔记（标题、正文、图片、标签、协作者、待办项至少有一个非空）
      const hasContent = updatedNote.title?.trim() ||
        updatedNote.content?.trim() ||
        (updatedNote.images && updatedNote.images.length > 0) ||
        (updatedNote.labelSet && updatedNote.labelSet.length > 0) ||
        (updatedNote.collaboratorList && updatedNote.collaboratorList.length > 0) ||
        (updatedNote.listItems && updatedNote.listItems.some(item => item.content.trim() !== ""));
      if (hasContent) {
        setIsSubmitting(true);
        createNote(updatedNote)
          .unwrap()
          .then(() => {
            // 成功时关闭卡片并重置协作者数组
            dispatch(resetCollaboratorArray());
            toggleTakeNoteActive();
          })
          .catch((error) => {
            // 失败时显示错误提示，保持卡片打开以便用户重试
            showErrorToast("笔记保存失败，请重试");
            if (process.env.NODE_ENV === 'development') {
              console.error("Failed to create note:", error);
            }
          })
          .finally(() => {
            setIsSubmitting(false);
          });
      } else {
        // 无内容直接关闭
        dispatch(resetCollaboratorArray());
        toggleTakeNoteActive();
      }
    },
    [createNote, isSubmitting, dispatch, toggleTakeNoteActive, showErrorToast]
  );

  const onCheckboxIconClick = (): void => {
    createNoteContext.onCheckboxClick();
  };

  const onLabelAddIconClick = (): void => {
    changeActiveCard(NoteCardType.LABEL);
  };

  const onReminderIconClick = (event?: React.MouseEvent<HTMLElement>): void => {
    createNoteContext.onReminderClick(event);
  };

  const onImageIconClick = (): void => {
    createNoteContext.onImageAddClick();
  };

  const onCollaboratorIconClick = (): void => {
    changeActiveCard(NoteCardType.COLLABORATOR);
  };

  // 点击笔记外部自动保存（提醒弹窗打开时跳过）
  useEffect(() => {
    const handleClickOutsideNote = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const isClickInsideNote = takeNoteDetailsRef.current?.contains(target);
      const isClickInsideTemplateDialog = templateDialogRef?.current?.contains(target) ?? false;
      // 提醒弹窗打开时，不自动保存（用户正在选择提醒时间）
      // 模板对话框打开时也不自动保存
      if (!isClickInsideNote && !isClickInsideTemplateDialog && !reminderAnchorRef.current) {
        const currentNoteData = noteDataRef.current;
        const currentCollaboratorArray = collaboratorArrayRef.current;
        const updatedNote: CreateNoteType = {
          ...currentNoteData,
          collaboratorList: currentCollaboratorArray,
          listItems: currentNoteData.listItems.filter(item => item.content.trim() !== ""),
        };
        dispatchCreatedNote(updatedNote);
        dispatch(setCollaboratorError(""));
      }
    };
    document.addEventListener("mousedown", handleClickOutsideNote);
    return () => {
      document.removeEventListener("mousedown", handleClickOutsideNote);
    };
  }, [dispatch, dispatchCreatedNote, templateDialogRef]);
  return {
    labelArray,
    takeNoteDetailsRef,
    onCheckboxIconClick,
    onLabelAddIconClick,
    onReminderIconClick,
    onImageIconClick,
    onCollaboratorIconClick,
    onArchiveClick,
    onPinClick,
    handleNoteSubmit,
    textareaRef,
    handleContentChange,
    colorPaletteRef,
    createNoteContext,
    collaboratorArray,
  };
};

export default useTakeNoteDetails;
