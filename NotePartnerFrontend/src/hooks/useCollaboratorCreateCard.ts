import { useLazyCheckUserExistQuery, useFetchAllUsersQuery } from "api/usersApi";
import { CollaboratorCardPropsType, UpdateCollaboratorType } from "notetypes";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { NoteCardType } from "utility/miscsUtils";
import { extractErrorFromObject } from "utility/reduxutils/errorUtils";
import { validateEmail } from "utility/validationutils/authValidationUtils";
import {
  addCollaborators,
  removeCollaborator,
  removeNewCollaborator,
  setCollaboratorError,
  setCurrentCollabAfterExistenceCheck,
  setCurrentCollaborator,
  setNewCollaboratorArray,
} from "../redux/users/usersSlice";
import zhCN from "i18n/zh-CN";

const USER_PAGE_SIZE = 20;

const useCollaboratorCreateCard = ({
  changeActiveCard,
}: CollaboratorCardPropsType) => {
  const loggedInUserData = useSelector(
    (state: RootState) => state.auth.authUserData
  );

  const dispatch = useDispatch<AppDispatch>();

  const [
    triggerCheckUserExist,
    {
      currentData: userCheckData,
      error: userCheckError,
    },
  ] = useLazyCheckUserExistQuery();

  useEffect(() => {
    if (userCheckData)
      dispatch(setCurrentCollabAfterExistenceCheck(userCheckData));
  }, [dispatch, userCheckData]);

  useEffect(() => {
    if (userCheckError)
      dispatch(setCollaboratorError(extractErrorFromObject(userCheckError)));
  }, [dispatch, userCheckError]);

  const collaboratorRef = useRef<HTMLDivElement>(null);

  const collaboratorExistError = useSelector(
    (state: RootState) => state.users.collaboratorCreateError
  );

  const currentCollaborator = useSelector(
    (state: RootState) => state.users.currentCollaborator
  );

  const [owner, setOwner] = useState<UpdateCollaboratorType>(
    {} as UpdateCollaboratorType
  );

  const collaboratorArray = useSelector(
    (state: RootState) => state.users.collaboratorArray
  );

  const newCollaboratorArray = useSelector(
    (state: RootState) => state.users.newCollaboratorArray
  );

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

  useEffect(() => {
    dispatch(setNewCollaboratorArray([]));
    const ownerObject: UpdateCollaboratorType = {
      id: loggedInUserData?.id,
      name: loggedInUserData?.fullName,
      email: loggedInUserData?.email,
      profilePicture: loggedInUserData?.profilePicture || undefined,
    };
    setOwner(ownerObject);
  }, [
    dispatch,
    loggedInUserData?.email,
    loggedInUserData?.fullName,
    loggedInUserData?.id,
    loggedInUserData?.profilePicture,
  ]);

  // 过滤用户列表（排除当前用户、owner和已添加的协作者，不限制角色）
  const filteredUsers = useMemo(() => {
    if (!allUsers || !Array.isArray(allUsers)) return [];

    const existingEmails = new Set([
      loggedInUserData?.email,
      ...collaboratorArray.map((c) => c.email),
      ...newCollaboratorArray.map((c) => c.email),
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
  }, [
    allUsers,
    debouncedQuery,
    collaboratorArray,
    newCollaboratorArray,
    loggedInUserData?.email,
  ]);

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
    changeActiveCard(NoteCardType.NOTE);
  };

  const handleCollaboratorSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    dispatchCreateCollaborator();
  };

  const dispatchCreateCollaborator = () => {
    if (newCollaboratorArray.length > 0) {
      dispatch(addCollaborators(newCollaboratorArray));
      changeActiveCard(NoteCardType.NOTE);
    }
  };

  // 从下拉列表选择用户
  const handleSelectUser = (user: UpdateCollaboratorType) => {
    dispatch(setNewCollaboratorArray([...newCollaboratorArray, user]));
    setSearchQuery("");
    setShowDropdown(false);
  };

  const handleCancelClick = (
    event: React.MouseEvent<HTMLButtonElement, MouseEvent>
  ) => {
    event.preventDefault();
    dispatch(setNewCollaboratorArray([]));
    dispatch(setCurrentCollaborator({} as UpdateCollaboratorType));
    dispatch(setCollaboratorError(""));
    changeActiveCard(NoteCardType.NOTE);
  };

  const handleCloseClick = () => {
    dispatch(setCurrentCollaborator({ id: 0, email: "", name: "" }));
    dispatch(setCollaboratorError(""));
  };

  const handleDoneClick = () => {
    const error = validateForm();
    if (error) {
      dispatch(setCollaboratorError(error));
    } else if (checkAlreadyExist()) {
      dispatch(setCollaboratorError(zhCN.collaborator.emailExists));
    } else {
      triggerCheckUserExist(currentCollaborator);
    }
  };

  const checkExistence = (collabArray: UpdateCollaboratorType[]) => {
    return collabArray.some(
      (collaborator) => collaborator.email === currentCollaborator.email
    );
  };

  const checkAlreadyExist = () => {
    return (
      checkExistence(collaboratorArray) ||
      checkExistence(newCollaboratorArray) ||
      currentCollaborator.email === loggedInUserData?.email
    );
  };

  const handleCollaboratorChange = (event: { target: { value: string } }) => {
    const { value } = event.target;
    const collaborator: UpdateCollaboratorType = {
      id: 0,
      email: value,
      name: "",
    };
    dispatch(setCurrentCollaborator(collaborator));
    if (value.trim() !== "") {
      dispatch(setCollaboratorError(""));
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
    setTimeout(() => setShowDropdown(false), 200);
  };

  const handleRemoveCollaborator = (email: string) => {
    dispatch(removeCollaborator(email));
  };

  const handleRemoveNewCollaborator = (email: string) => {
    dispatch(removeNewCollaborator(email));
  };

  return {
    owner,
    collaboratorRef,
    handleBackClick,
    collaboratorExistError,
    handleCollaboratorSubmit,
    loggedInUserData,
    collaboratorArray,
    handleCollaboratorChange,
    currentCollaborator,
    handleDoneClick,
    handleCancelClick,
    newCollaboratorArray,
    handleCloseClick,
    // 移除
    handleRemoveCollaborator,
    handleRemoveNewCollaborator,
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

export default useCollaboratorCreateCard;
