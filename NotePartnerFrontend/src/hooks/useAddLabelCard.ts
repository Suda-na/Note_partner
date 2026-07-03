import { useLazyGetAllLabelsQuery } from "api/labelsApi";
import { CreateLabelType, UpdateLabelType } from "labeltypes";
import { LabelCardPropsType } from "notetypes";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { NoteCardType } from "utility/miscsUtils";
import {
  deleteLabelInNote,
  insertNewLabelInNote,
} from "../redux/labels/labelSlice";

const useAddLabelCard = ({ changeActiveCard }: LabelCardPropsType) => {
  const dispatch = useDispatch<AppDispatch>();
  const [fetchLabels, { data: fetchedLabels = [], isLoading }] =
    useLazyGetAllLabelsQuery();

  // 打开标签选择时自动加载标签列表
  useEffect(() => {
    fetchLabels();
  }, [fetchLabels]);

  // RTK Query 和 Redux 缓存数据
  const cachedLabels = useSelector((state: RootState) => state.labels.labels);
  const labels: UpdateLabelType[] =
    fetchedLabels.length > 0 ? fetchedLabels : cachedLabels;

  const labelArray = useSelector((state: RootState) => state.labels.labelArray);

  const handleExcludeLabelClick = (label: CreateLabelType) => {
    dispatch(deleteLabelInNote(label.labelName));
  };

  const handleIncludeLabelClick = (label: CreateLabelType) => {
    dispatch(insertNewLabelInNote(label));
  };

  const handleCloseClick = () => {
    changeActiveCard(NoteCardType.NOTE);
  };

  return {
    handleCloseClick,
    labels,
    labelArray,
    isLoading,
    handleIncludeLabelClick,
    handleExcludeLabelClick,
  };
};

export default useAddLabelCard;
