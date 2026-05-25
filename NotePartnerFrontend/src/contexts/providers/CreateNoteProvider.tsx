import { useUploadImageMutation } from "api/imagesApi";
import CreateNoteContext from "contexts/CreateNoteContext";
import { NoteContextProps } from "global";
import { CreateNoteType, ListItemType } from "notetypes";
import React, { ReactNode, useCallback, useMemo, useRef, useState } from "react";
import ReminderPicker from "../../components/notes/reminder/ReminderPicker";
import { initialCreateNoteValue } from "utility/reduxutils/noteUtils";

const CreateNoteProvider = ({ children }: NoteContextProps): ReactNode => {
  const [noteData, setNoteData] = useState<CreateNoteType>(
    initialCreateNoteValue
  );
  const [isListNote, setIsListNote] = useState<Boolean>(false);
  const [reminderAnchorEl, setReminderAnchorEl] = useState<HTMLElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [uploadImage, { isLoading: imageUploading }] = useUploadImageMutation();

  const handleChange = useCallback(
    (event: { target: { name: any; value: any } }) => {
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
        setNoteData((prevValues) => ({
          ...prevValues,
          content: "",
          listItems: [{ content: "", done: false, orderIndex: 0, createdAt: "", updatedAt: "" }],
        }));
      } else {
        setNoteData((prevValues) => ({
          ...prevValues,
          listItems: [],
        }));
      }
      return next;
    });
  }, []);

  const onDeleteClick = useCallback((): void => {}, []);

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

      for (let i = 0; i < files.length; i++) {
        const file = files[i]!;
        try {
          const imageUrl = await uploadImage(file).unwrap();
          setNoteData((prevValues) => ({
            ...prevValues,
            images: [...prevValues.images, imageUrl],
          }));
        } catch (error) {
          console.error("Failed to upload image:", error);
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
        { content: "", done: false, orderIndex: prevValues.listItems.length, createdAt: "", updatedAt: "" },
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
      isListNote,
      onAddListItem,
      onRemoveListItem,
      onToggleListItem,
      onChangeListItem,
      onImageAddClick,
      onImageChange,
      onImageRemove,
      imageUploading,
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
        currentReminder={noteData.reminder}
      />
      {children}
    </CreateNoteContext.Provider>
  );
};

export default CreateNoteProvider;
