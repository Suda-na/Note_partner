import { labelsApi } from "api/labelsApi";
import { CreateLabelType } from "labeltypes";
import React, { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "redux/store";
import { useToast } from "contexts/ToastContext";
import { extractErrorMessage } from "utility/reduxutils/errorUtils";
import { initialCreateLabelValue } from "utility/reduxutils/labelUtils";
import { createLabel } from "../redux/asyncThunks";
import { insertNewLabel } from "../redux/labels/labelSlice";
const useAddLabel = () => {
  const [labelData, setLabelData] = useState<CreateLabelType>(
    initialCreateLabelValue
  );
  const [createdLabelLoading, setCreatedLabelLoading] = useState(false);
  const dispatch = useDispatch<AppDispatch>();
  const toast = useToast();

  const handleChange = (event: { target: { value: string } }) => {
    const { value } = event.target;
    setLabelData((prevValues) => ({
      ...prevValues,
      labelName: value,
    }));
  };

  const handleCloseClick = () => {
    setLabelData((prevValues) => ({
      ...prevValues,
      labelName: "",
      important: false,
    }));
  };

  const handleImportantClick = () => {
    setLabelData((prevValues) => ({
      ...prevValues,
      important: !prevValues.important,
    }));
  };

  const dispatchCreateLabel = useCallback(() => {
    const trimmedName = labelData.labelName.trim();
    if (trimmedName === "") {
      return;
    }
    if (trimmedName.length > 50) {
      toast.warning("标签名称不能超过50个字符");
      return;
    }
    const labelPayload = { ...labelData, labelName: trimmedName };
    setCreatedLabelLoading(true);
    dispatch(createLabel(labelPayload))
      .then(() => {
        dispatch(insertNewLabel());
        dispatch(labelsApi.util.invalidateTags(["Labels"]));
        handleCloseClick();
      })
      .catch((error) => {
        toast.error("标签创建失败：" + extractErrorMessage(error));
      })
      .finally(() => {
        setCreatedLabelLoading(false);
      });
  }, [labelData, dispatch, toast]);

  const handleLabelSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    dispatchCreateLabel();
  };

  return {
    labelData,
    createdLabelLoading,
    handleChange,
    handleCloseClick,
    handleImportantClick,
    handleLabelSubmit,
  };
};

export default useAddLabel;
