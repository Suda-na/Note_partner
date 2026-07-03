import LabelImportantTwoToneIcon from "@mui/icons-material/LabelImportantTwoTone";
import { Chip } from "@mui/material";
import { DisplayLabelTypes } from "labeltypes";
import React from "react";

const DisplayLabel = (props: DisplayLabelTypes) => {
  const { label, onLabelRemoveClick, readOnly } = props;

  return (
    <Chip
      icon={
        <LabelImportantTwoToneIcon
          style={{
            color: label.important ? "#ffc61a" : "#5f6368",
            fontSize: "16px",
          }}
        />
      }
      label={label.labelName}
      sx={{
        marginLeft: "4px",
        marginBottom: "4px",
        maxWidth: "100%",
        // 固定标签颜色，不随亮/暗模式变化
        backgroundColor: "rgba(0, 0, 0, 0.08)",
        color: "#37352F",
        "& .MuiChip-deleteIcon": {
          color: "#5f6368",
          ":hover": {
            color: "#37352F",
          },
        },
        // 确保暗色模式下也不变色
        "@media (prefers-color-scheme: dark), [data-theme='dark']": {
          backgroundColor: "rgba(255, 255, 255, 0.12)",
          color: "#EBEBEB",
          "& .MuiChip-deleteIcon": {
            color: "#9B9B9B",
            ":hover": {
              color: "#EBEBEB",
            },
          },
        },
      }}
      size="small"
      variant="filled"
      // 只读模式下不显示删除按钮
      onDelete={!readOnly && onLabelRemoveClick ? () => onLabelRemoveClick(label.id) : undefined}
    />
  );
};

export default DisplayLabel;
