import CheckBoxOutlineBlankOutlinedIcon from "@mui/icons-material/CheckBoxOutlineBlankOutlined";
import CheckBoxOutlinedIcon from "@mui/icons-material/CheckBoxOutlined";
import { CircularProgress, IconButton } from "@mui/material";
import useAddLabelCard from "hooks/useAddLabelCard";
import { LabelCardPropsType } from "notetypes";
import React from "react";
import zhCN from "i18n/zh-CN";

const LabelsCard = ({ changeActiveCard }: LabelCardPropsType) => {
  const {
    handleCloseClick,
    labelArray,
    labels,
    isLoading,
    handleIncludeLabelClick,
    handleExcludeLabelClick,
  } = useAddLabelCard({
    changeActiveCard,
  });

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <div
        className="card note-sub-card"
        style={{
          height: "auto",
          width: "min(35rem, calc(100vw - 2rem))",
        }}
      >
        <div className="card-header" style={{ fontWeight: 600 }}>
          {zhCN.label.addLabels}
        </div>
        <div
          className="scroll-overflow my-1 custom-scrollbar"
          style={{ maxHeight: "280px", overflowY: "auto" }}
        >
          {isLoading ? (
            <div
              className="d-flex justify-content-center align-items-center"
              style={{ padding: "2rem" }}
            >
              <CircularProgress size={24} />
            </div>
          ) : labels.length === 0 ? (
            <div
              className="d-flex justify-content-center align-items-center"
              style={{
                padding: "2rem",
                color: "#757575",
                fontSize: "14px",
              }}
            >
              {"暂无标签，请在标签管理中创建"}
            </div>
          ) : (
            <div
              className="d-flex flex-wrap mx-1"
              style={{ width: "100%" }}
            >
              {labels.map((label) => {
                const isSelected = labelArray.find(
                  (labelItem) => labelItem.labelName === label.labelName
                );
                return (
                  <div
                    key={label.id}
                    className="d-flex align-items-center"
                    style={{
                      width: "50%",
                      padding: "4px 0",
                    }}
                  >
                    <IconButton
                      onClick={() =>
                        isSelected
                          ? handleExcludeLabelClick(label)
                          : handleIncludeLabelClick(label)
                      }
                      size="small"
                    >
                      {isSelected ? (
                        <CheckBoxOutlinedIcon
                          style={{ color: "green", fontSize: "20px" }}
                        />
                      ) : (
                        <CheckBoxOutlineBlankOutlinedIcon
                          style={{ fontSize: "20px" }}
                        />
                      )}
                    </IconButton>
                    <span style={{ fontSize: "14px", cursor: "default" }}>
                      {label.labelName}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="d-flex justify-content-end mx-2 my-2">
          <button
            type="button"
            onClick={handleCloseClick}
            className="btn btn-sm fw-medium card-button mx-2"
          >
            {zhCN.close}
          </button>
        </div>
      </div>
    </form>
  );
};

export default LabelsCard;
