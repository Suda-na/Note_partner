import { useUpdateNote } from "contexts/hooks/useUpdateNote";
import { UpdateCollaboratorType, UpdateNoteType } from "notetypes";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { NoteCardType } from "utility/miscsUtils";
import { validateEmail } from "utility/validationutils/authValidationUtils";
import { addCollaborator, deleteCollaborator } from "../redux/asyncThunks";
import {
  setCollaboratorUpdateError,
  updateUserNote,
} from "../redux/notes/noteSlice";
import zhCN from "i18n/zh-CN";
import { useFetchAllUsersQuery } from "api/usersApi";
import { notesApi } from "api/notesApi";

const USER_PAGE_SIZE = 20;

const useModalCollaboratorCard = () => {
  const updateNoteContext = useUpdateNote();

  const [collaboratorArray, setCollaboratorArray] = useState<
    UpdateCollaboratorType[]
  >(updateNoteContext.noteData.collaboratorList);

  const collaboratorUpdateError = useSelector(
    (state: RootState) => state.notes.noteUpdateError
  );

  const dispatch = useDispatch<AppDispatch>();

  // 将 API 返回的最新协作者列表同步到 RTK Query 缓存和本地状态，
  // 解决 updateUserNote() 只更新 Redux notesById 不更新 RTK Query 缓存的问题
  const syncCollaboratorList = useCallback(
    (updatedNote: UpdateNoteType) => {
      if (!updatedNote?.collaboratorList) return;
      const noteId = updatedNote.id;
      // 更新所有 RTK Query 缓存中的协作者列表
      const queryEndpoints = ["getAllNotes", "getArchiveNotes", "getTrashNotes", "getReminderNotes"] as const;
      for (const endpoint of queryEndpoints) {
        dispatch(
          notesApi.util.updateQueryData(endpoint, undefined, (draft) => {
            // 同时更新 notes 数组和 notesById 映射，保持一致性
            const noteInArray = draft.notes.find((n) => n.id === noteId);
            if (noteInArray) {
              noteInArray.collaboratorList = updatedNote.collaboratorList;
            }
            if (draft.notesById[noteId]) {
              draft.notesById[noteId].collaboratorList = updatedNote.collaboratorList;
            }
            return draft;
          })
        );
      }
      // 同时更新 Context 中的 noteData（通过 updateUserNote）
      dispatch(updateUserNote());
    },
    [dispatch]
  );

  const [currentCollaborator, setCurrentCollaborator] =
    useState<UpdateCollaboratorType>({} as UpdateCollaboratorType);

  // 搜索相关状态
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [visibleUserCount, setVisibleUserCount] = useState(USER_PAGE_SIZE);

  // 防抖：300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setVisibleUserCount(USER_PAGE_SIZE);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // 获取所有用户（使用RTK Query，自动处理Token刷新）
  const { data: allUsers } = useFetchAllUsersQuery();
  const currentUser = useSelector(
    (state: RootState) => state.auth.authUserData
  );

  // 过滤用户列表（排除当前用户和已添加的协作者，不限制角色）
  const filteredUsers = useMemo(() => {
    if (!allUsers || !Array.isArray(allUsers)) return [];

    const existingEmails = new Set([
      currentUser?.email,
      ...collaboratorArray.map((c) => c.email),
    ]);

    return allUsers
      .filter(
        (user) =>
          !existingEmails.has(user.email) &&
          (user.email.toLowerCase().includes(debouncedQuery.toLowerCase()) ||
            user.fullName.toLowerCase().includes(debouncedQuery.toLowerCase()))
      )
      .map((user) => ({
        id: user.id,
        email: user.email,
        name: user.fullName,
        lastActive: user.updatedAt,
        profilePicture: user.profilePicture || undefined,
      }));
  }, [allUsers, debouncedQuery, collaboratorArray, currentUser?.email]);

  // 分页：只显示前 visibleUserCount 个
  const visibleUsers = useMemo(() => {
    return filteredUsers.slice(0, visibleUserCount);
  }, [filteredUsers, visibleUserCount]);

  const hasMoreUsers = visibleUserCount < filteredUsers.length;

  const loadMoreUsers = useCallback(() => {
    setVisibleUserCount((prev) => prev + USER_PAGE_SIZE);
  }, []);

  const validateForm = (): string => {
    const error = validateEmail(currentCollaborator.email);
    return error;
  };

  const handleBackClick = () => {
    updateNoteContext.changeActiveCard(NoteCardType.NOTE);
  };

  const handleCollaboratorSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const error = validateForm();
    if (error) {
      dispatch(setCollaboratorUpdateError(error));
    } else if (checkAlreadyExist()) {
      dispatch(setCollaboratorUpdateError(zhCN.collaborator.emailExists));
    } else dispatchAddCollaborator();
  };

  const dispatchAddCollaborator = () => {
    const noteId = updateNoteContext?.noteData?.id;
    dispatch(
      addCollaborator({
        collaboratorEmail: currentCollaborator.email,
        noteId: noteId,
      })
    ).then((result) => {
      if (addCollaborator.fulfilled.match(result)) {
        syncCollaboratorList(result.payload as UpdateNoteType);
        setCurrentCollaborator({ id: 0, email: "", name: "" });
      } else {
        dispatch(setCollaboratorUpdateError((result.payload as string) || zhCN.collaborator.creatorOnly));
      }
    });
  };

  // 从下拉列表选择用户
  const handleSelectUser = (user: UpdateCollaboratorType) => {
    // 前端防重：检查是否已是协作者
    if (collaboratorArray.some((c) => c.email === user.email)) {
      dispatch(setCollaboratorUpdateError(zhCN.collaborator.emailExists));
      return;
    }
    const noteId = updateNoteContext?.noteData?.id;
    dispatch(
      addCollaborator({
        collaboratorEmail: user.email,
        noteId: noteId,
      })
    ).then((result) => {
      if (addCollaborator.fulfilled.match(result)) {
        syncCollaboratorList(result.payload as UpdateNoteType);
        setSearchQuery("");
        setShowDropdown(false);
      } else {
        dispatch(setCollaboratorUpdateError((result.payload as string) || zhCN.collaborator.creatorOnly));
      }
    });
  };

  const handleRemoveCollaborator = (collaboratorEmail: string) => {
    const noteId = updateNoteContext?.noteData?.id;
    if (noteId && collaboratorEmail) {
      dispatch(
        deleteCollaborator({
          noteId: noteId,
          collaboratorEmail: collaboratorEmail,
        })
      ).then((result) => {
        if (deleteCollaborator.fulfilled.match(result)) {
          syncCollaboratorList(result.payload as UpdateNoteType);
        } else {
          dispatch(setCollaboratorUpdateError((result.payload as string) || zhCN.collaborator.removeFailed));
        }
      });
    }
  };

  const handleCloseClick = () => {
    setCurrentCollaborator({ id: 0, email: "", name: "" });
    dispatch(setCollaboratorUpdateError(""));
  };

  const checkExistence = (collabArray: UpdateCollaboratorType[]) => {
    return (
      collabArray.some(
        (collaborator) => collaborator.email === currentCollaborator.email
      ) ||
      currentCollaborator.email === updateNoteContext.noteData.createdBy.email
    );
  };

  const checkAlreadyExist = () => {
    return checkExistence(collaboratorArray);
  };

  const handleCollaboratorChange = (event: { target: { value: string } }) => {
    const { value } = event.target;
    const collaborator: UpdateCollaboratorType = {
      id: 0,
      email: value,
      name: "",
    };
    setCurrentCollaborator(collaborator);
    if (value.trim() !== "") {
      dispatch(setCollaboratorUpdateError(""));
    }
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setShowDropdown(true);
  };

  const handleInputFocus = () => {
    setShowDropdown(true);
  };

  const handleInputBlur = () => {
    // 延迟关闭，让点击事件先触发
    setTimeout(() => setShowDropdown(false), 200);
  };

  const moveNoteOwnerToTop = useMemo(() => {
    const owner = updateNoteContext.noteData.createdBy;
    const collabList = updateNoteContext.noteData.collaboratorList;
    const filteredList = collabList.filter(
      (collab) => collab.email !== owner.email
    );
    filteredList.unshift(owner);
    return filteredList;
  }, [
    updateNoteContext.noteData.collaboratorList,
    updateNoteContext.noteData.createdBy,
  ]);

  useEffect(() => {
    return () => {
      const collaborator: UpdateCollaboratorType = {
        id: 0,
        email: "",
        name: "",
      };
      setCurrentCollaborator(collaborator);
      dispatch(setCollaboratorUpdateError(""));
    };
  }, [dispatch]);

  useEffect(() => {
    setCollaboratorArray(moveNoteOwnerToTop);
  }, [moveNoteOwnerToTop, updateNoteContext.noteData.collaboratorList]);

  return {
    collaboratorArray,
    handleBackClick,
    handleCollaboratorSubmit,
    collaboratorUpdateError,
    dispatch,
    currentCollaborator,
    handleRemoveCollaborator,
    handleCloseClick,
    handleCollaboratorChange,
    // 搜索相关
    searchQuery,
    showDropdown,
    filteredUsers: visibleUsers,
    hasMoreUsers,
    loadMoreUsers,
    handleSelectUser,
    handleSearchChange,
    handleInputFocus,
    handleInputBlur,
  };
};

export default useModalCollaboratorCard;
