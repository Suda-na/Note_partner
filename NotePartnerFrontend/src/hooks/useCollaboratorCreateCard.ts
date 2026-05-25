import { useLazyCheckUserExistQuery } from "api/usersApi";
import { CollaboratorCardPropsType, UpdateCollaboratorType } from "notetypes";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { NoteCardType } from "utility/miscsUtils";
import { extractErrorFromObject } from "utility/reduxutils/errorUtils";
import { validateEmail } from "utility/validationutils/authValidationUtils";
import {
  addCollaborators,
  setCollaboratorError,
  setCurrentCollabAfterExistenceCheck,
  setCurrentCollaborator,
  setNewCollaboratorArray,
} from "../redux/users/usersSlice";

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
      isLoading: userCheckLoading,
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

  useEffect(() => {
    dispatch(setNewCollaboratorArray([]));
    const ownerObject: UpdateCollaboratorType = {
      id: loggedInUserData?.id,
      name: loggedInUserData?.fullName,
      email: loggedInUserData?.email,
    };
    setOwner(ownerObject);
  }, [
    dispatch,
    loggedInUserData?.email,
    loggedInUserData?.fullName,
    loggedInUserData?.id,
  ]);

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
      dispatch(setCollaboratorError("This email already exists"));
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

  const handleCollaboratorChange = (event: { target: { value: any } }) => {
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
  };
};

export default useCollaboratorCreateCard;
