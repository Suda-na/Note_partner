import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import DoneIcon from "@mui/icons-material/Done";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import LabelImportantTwoToneIcon from "@mui/icons-material/LabelImportantTwoTone";
import { IconButton, Tooltip } from "@mui/material";
import ConfirmDialog from "components/common/ConfirmDialog";
import useEditLabel from "hooks/useEditLabel";
import { UpdateLabelCardPropsType } from "labeltypes";
import React, { useState } from "react";
import { getDateTime } from "utility/datetimeutils/dateTime";

const UpdateLabelCard = ({ label, index }: UpdateLabelCardPropsType) => {
  const {
    isEditOn,
    labelData,
    inputRef,
    wrapperRef,
    handleImportantClick,
    handleDeleteClick,
    handleChange,
    handleCloseClick,
    handleEditClick,
    handleLabelSubmit,
    checkForLabelChange,
  } = useEditLabel({ label, index });

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const getLabelDateTime = (timestamp: string | null) => {
    return timestamp ? getDateTime(timestamp) : "";
  };

  return (
    <div className="p-2 g-col-2 mb-2">
      <form onSubmit={handleLabelSubmit}>
        <div className="align-content-center edit-label-card ">
          <div className="input-group input-group-sm mt-2" ref={wrapperRef}>
            <span
              className="input-group-text bg-white bg-opacity-75"
            >
              <LabelImportantTwoToneIcon
                style={{
                  color: labelData.important ? "#ffc61a" : "",
                }}
                fontSize="inherit"
              />
            </span>

            <input
              type="text"
              placeholder="输入标签名称..."
              aria-label="输入标签名称"
              aria-describedby="addon-wrapping"
              className="form-control border-opacity-75 input-box-border edit-label-input"
              id="label"
              name="label"
              value={labelData.labelName}
              onChange={handleChange}
              ref={inputRef}
              readOnly={!isEditOn}
            />

            {isEditOn && (
              <>
                <span
                  className="input-group-text bg-white bg-opacity-75"
                >
                  <Tooltip title={"完成"}>
                    <IconButton type="submit">
                      <DoneIcon style={{ fontSize: "16px", color: "green" }} />
                    </IconButton>
                  </Tooltip>
                </span>
                <span
                  className="input-group-text bg-white bg-opacity-75"
                >
                  <Tooltip
                    title={
                      !labelData.important
                        ? "标记为重要"
                        : "标记为普通"
                    }
                  >
                    <IconButton
                      onClick={(event) => handleImportantClick(event)}
                    >
                      <LabelImportantTwoToneIcon
                        style={{
                          fontSize: "16px",
                          color: !labelData.important ? "#ffc61a" : "",
                        }}
                      />
                    </IconButton>
                  </Tooltip>
                </span>

                <span
                  className="input-group-text bg-white bg-opacity-75"
                >
                  <Tooltip title={checkForLabelChange() ? "取消" : "关闭"}>
                    <IconButton onClick={handleCloseClick}>
                      <CloseOutlinedIcon
                        style={{ fontSize: "16px", color: "red" }}
                      />
                    </IconButton>
                  </Tooltip>
                </span>
              </>
            )}

            <span
              className="input-group-text bg-white bg-opacity-75"
            >
              <Tooltip
                title={
                  <span>
                    创建时间：{getLabelDateTime(labelData.createdAt)}
                    <br />
                    更新时间：{getLabelDateTime(labelData.updatedAt)}
                  </span>
                }
              >
                <IconButton>
                  <InfoOutlinedIcon
                    style={{ color: "blue", fontSize: "15px" }}
                  />
                </IconButton>
              </Tooltip>
            </span>

            <span
              className="input-group-text bg-white bg-opacity-75"
            >
              <Tooltip title={"删除"}>
                <IconButton onClick={() => setShowDeleteConfirm(true)}>
                  <DeleteOutlinedIcon style={{ fontSize: "15px" }} />
                </IconButton>
              </Tooltip>
            </span>
            {!isEditOn && (
              <span
                className="input-group-text bg-white bg-opacity-75"
              >
                <Tooltip title={"编辑"}>
                  <IconButton onClick={handleEditClick}>
                    <EditOutlinedIcon style={{ fontSize: "15px" }} />
                  </IconButton>
                </Tooltip>
              </span>
            )}
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={showDeleteConfirm}
        title="删除标签"
        message="删除标签将移除所有笔记中的该标签关联，是否继续？"
        confirmLabel="删除"
        confirmColor="error"
        onConfirm={() => {
          handleDeleteClick();
          setShowDeleteConfirm(false);
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};

export default UpdateLabelCard;
