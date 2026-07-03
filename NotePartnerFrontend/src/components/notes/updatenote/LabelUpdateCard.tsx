import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import CheckBoxOutlineBlankOutlinedIcon from "@mui/icons-material/CheckBoxOutlineBlankOutlined";
import CheckBoxOutlinedIcon from "@mui/icons-material/CheckBoxOutlined";
import AddIcon from "@mui/icons-material/Add";
import { IconButton, Tooltip } from "@mui/material";
import useModalLabelCard from "hooks/useModalLabelCard";
import React from "react";

const LabelUpdateCard = () => {
  const {
    labelArray,
    labelsState,
    handleBackClick,
    handleCloseClick,
    handleExcludeLabelClick,
    handleIncludeLabelClick,
    newLabelName,
    handleNewLabelChange,
    handleCreateNewLabel,
  } = useModalLabelCard();

  const {
    data: userLabels,
  } = labelsState;

  return (
    <form>
      <div
        className="card "
        style={{
          height: "auto",
          width: "35rem",
        }}
      >
        <div className="card-header d-flex" style={{ fontWeight: 600 }}>
          <div style={{ marginLeft: "-8px" }}>
            <Tooltip title={"返回笔记"}>
              <IconButton onClick={handleBackClick}>
                <ArrowBackRoundedIcon />
              </IconButton>
            </Tooltip>
          </div>
          <span style={{ marginTop: "8px", marginLeft: "2px" }}>标签</span>
        </div>
        <div className="px-3 pt-2">
          <div className="d-flex align-items-center mb-2">
            <input
              type="text"
              placeholder="创建新标签..."
              className="form-control form-control-sm"
              value={newLabelName}
              onChange={handleNewLabelChange}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreateNewLabel(e as any);
                }
              }}
            />
            <Tooltip title={"创建并关联"}>
              <IconButton onClick={(e) => handleCreateNewLabel(e as any)} size="small" sx={{ ml: 0.5 }}>
                <AddIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </div>
        </div>
        <div className="scroll-overflow my-1 custom-scrollbar">
          <div
            className="d-flex flex-column flex-wrap mx-1"
            style={{ width: "100%" }}
          >
            {userLabels?.map((label) => {
              return (
                <div
                  key={label.id}
                  className="d-flex mt-1"
                  style={{ width: "33%", justifyContent: "flex-start" }}
                >
                  {labelArray.find(
                    (labelItem) => label.labelName === labelItem.labelName
                  ) ? (
                    <IconButton onClick={() => handleExcludeLabelClick(label)}>
                      <CheckBoxOutlinedIcon style={{ color: "green" }} />
                    </IconButton>
                  ) : (
                    <IconButton onClick={() => handleIncludeLabelClick(label)}>
                      <CheckBoxOutlineBlankOutlinedIcon />
                    </IconButton>
                  )}
                  <div style={{ marginTop: "9px", marginLeft: "1px" }}>
                    {label.labelName}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="d-flex justify-content-end mx-2 my-2">
          <button
            onClick={handleCloseClick}
            className="btn btn-sm fw-medium card-button mx-2"
          >
            关闭
          </button>
        </div>
      </div>
    </form>
  );
};

export default LabelUpdateCard;
