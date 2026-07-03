import React from "react";
import DnsOutlinedIcon from "@mui/icons-material/DnsOutlined";
import GridViewOutlinedIcon from "@mui/icons-material/GridViewOutlined";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { setViewMode } from "../../redux/global/globalSlice";
import "./ViewSwitcher.scss";

interface ViewSwitcherProps {
  className?: string;
}

const ViewSwitcher: React.FC<ViewSwitcherProps> = ({ className = "" }) => {
  const isGridView = useSelector((state: RootState) => state.menus.isGridView);
  const dispatch = useDispatch<AppDispatch>();

  const handleListView = () => {
    dispatch(setViewMode(false));
  };

  const handleGridView = () => {
    dispatch(setViewMode(true));
  };

  return (
    <div className={`view-switcher ${className}`}>
      <button
        className={`view-switcher__btn ${!isGridView ? "view-switcher__btn--active" : ""}`}
        onClick={handleListView}
        aria-label="列表视图"
        title="列表视图"
      >
        <DnsOutlinedIcon fontSize="small" />
      </button>
      <button
        className={`view-switcher__btn ${isGridView ? "view-switcher__btn--active" : ""}`}
        onClick={handleGridView}
        aria-label="网格视图"
        title="网格视图"
      >
        <GridViewOutlinedIcon fontSize="small" />
      </button>
    </div>
  );
};

export default ViewSwitcher;