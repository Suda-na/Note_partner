import { useUploadImageMutation } from "api/imagesApi";
import CreateNoteContext from "contexts/CreateNoteContext";
import { NoteContextProps } from "global";
import { CreateNoteType } from "notetypes";
import React, { ReactNode, useCallback, useMemo, useRef, useState } from "react";
import ReminderPicker from "../../components/notes/reminder/ReminderPicker";
import { initialCreateNoteValue } from "utility/reduxutils/noteUtils";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

const CreateNoteProvider = ({ children }: NoteContextProps): ReactNode => {
  const [noteData, setNoteData] = useState<CreateNoteType>(
    initialCreateNoteValue
  );
  const [isListNote, setIsListNote] = useState<boolean>(false);
  const [reminderAnchorEl, setReminderAnchorEl] = useState<HTMLElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [uploadImage, { isLoading: imageUploading }] = useUploadImageMutation();
  const [imageError, setImageError] = useState<string | null>(null);

  const handleChange = useCallback(
    (event: { target: { name: string; value: string | boolean | number | string[] | null } }) => {
      const { name, value } = event.target;
      setNoteData((prevValues) => ({
        ...prevValues,
        [name]: value,
      }));
    },
    []
  );

  const onPinClick = useCallback(() => {
    setNoteData((prevValues) => ({
      ...prevValues,
      pinned: !prevValues.pinned,
      archived: false,
    }));
  }, []);

  const changeColorClick = useCallback((color: string) => {
    setNoteData((prevValues) => ({
      ...prevValues,
      color: color,
    }));
  }, []);

  const onCheckboxClick = useCallback((): void => {
    setIsListNote((prev) => {
      const next = !prev;
      if (next) {
        // 切换到列表模式：保留文本内容，添加空待办项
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
  }, []);

  const onDeleteClick = useCallback((): void => {}, []);

  const resetNoteData = useCallback(() => {
    setNoteData(initialCreateNoteValue);
    setIsListNote(false);
    setReminderAnchorEl(null);
    setImageError(null);
  }, []);

  const onReminderClick = useCallback((event?: React.MouseEvent<HTMLElement>) => {
    if (event) {
      setReminderAnchorEl(event.currentTarget);
    }
  }, []);

  const handleReminderClose = useCallback(() => {
    setReminderAnchorEl(null);
  }, []);

  const handleReminderSelect = useCallback((reminder: string) => {
    setNoteData((prevValues) => ({
      ...prevValues,
      reminder: reminder,
    }));
  }, []);

  const onImageClick = useCallback((): void => {
    imageInputRef.current?.click();
  }, []);

  const onImageAddClick = useCallback((): void => {
    imageInputRef.current?.click();
  }, []);

  const onImageChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files || files.length === 0) return;

      setImageError(null);

      for (let i = 0; i < files.length; i++) {
        const file = files[i]!;

        // 前端文件类型校验
        if (!file.type.startsWith("image/")) {
          setImageError(`"${file.name}" 不是图片文件，仅支持图片格式`);
          continue;
        }

        // 前端文件大小校验
        if (file.size > MAX_IMAGE_SIZE) {
          setImageError(`"${file.name}" 超过10MB大小限制`);
          continue;
        }

        try {
          const imageUrl = await uploadImage(file).unwrap();
          setNoteData((prevValues) => ({
            ...prevValues,
            images: [...prevValues.images, imageUrl],
          }));
        } catch (error) {
          if (process.env.NODE_ENV === 'development') {
            console.error("Failed to upload image:", error);
          }
          setImageError(`"${file.name}" 上传失败，请重试`);
        }
      }

      if (imageInputRef.current) {
        imageInputRef.current.value = "";
      }
    },
    [uploadImage]
  );

  const onImageRemove = useCallback((index: number) => {
    setNoteData((prevValues) => ({
      ...prevValues,
      images: prevValues.images.filter((_, i) => i !== index),
    }));
  }, []);

  const onAddListItem = useCallback(() => {
    setNoteData((prevValues) => {
      const newListItems = [
        ...prevValues.listItems,
        { content: "", done: false, orderIndex: prevValues.listItems.length, createdAt: null, updatedAt: null },
      ];
      return { ...prevValues, listItems: newListItems };
    });
  }, []);

  const onRemoveListItem = useCallback((index: number) => {
    setNoteData((prevValues) => {
      const newListItems = prevValues.listItems
        .filter((_, i) => i !== index)
        .map((item, i) => ({ ...item, orderIndex: i }));
      return { ...prevValues, listItems: newListItems };
    });
  }, []);

  const onToggleListItem = useCallback((index: number) => {
    setNoteData((prevValues) => {
      const newListItems = prevValues.listItems.map((item, i) =>
        i === index ? { ...item, done: !item.done } : item
      );
      return { ...prevValues, listItems: newListItems };
    });
  }, []);

  const onChangeListItem = useCallback((index: number, content: string) => {
    setNoteData((prevValues) => {
      const newListItems = prevValues.listItems.map((item, i) =>
        i === index ? { ...item, content } : item
      );
      return { ...prevValues, listItems: newListItems };
    });
  }, []);

  const noteContextValue = useMemo(
    () => ({
      noteData,
      changeColorClick,
      handleChange,
      onPinClick,
      onCheckboxClick,
      onDeleteClick,
      onReminderClick,
      onImageClick,
      reminderAnchorEl,
      handleReminderClose,
      handleReminderSelect,
      resetNoteData,
      isListNote,
      onAddListItem,
      onRemoveListItem,
      onToggleListItem,
      onChangeListItem,
      imageInputRef,
      onImageAddClick,
      onImageChange,
      onImageRemove,
      imageUploading,
      imageError,
    }),
    [
      handleChange,
      noteData,
      onCheckboxClick,
      onDeleteClick,
      onImageClick,
      onPinClick,
      onReminderClick,
      changeColorClick,
      reminderAnchorEl,
      handleReminderClose,
      handleReminderSelect,
      resetNoteData,
      isListNote,
      onAddListItem,
      onRemoveListItem,
      onToggleListItem,
      onChangeListItem,
      onImageAddClick,
      onImageChange,
      onImageRemove,
      imageUploading,
      imageError,
    ]
  );

  return (
    <CreateNoteContext.Provider value={noteContextValue}>
      <input
        type="file"
        ref={imageInputRef}
        style={{ display: "none" }}
        accept="image/*"
        multiple
        onChange={onImageChange}
      />
      <ReminderPicker
        anchorEl={reminderAnchorEl}
        onClose={handleReminderClose}
        onReminderSelect={handleReminderSelect}
        currentReminder={noteData.reminder ?? undefined}
      />
      {children}
    </CreateNoteContext.Provider>
  );
};

export default CreateNoteProvider;
