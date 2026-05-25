import LibraryAddCheckOutlinedIcon from "@mui/icons-material/LibraryAddCheckOutlined";
import PermMediaOutlinedIcon from "@mui/icons-material/PermMediaOutlined";
import { IconButton, Tooltip } from "@mui/material";
import { useCreateNote } from "contexts/hooks/useCreateNote";
import { TakeNotePropsType } from "notetypes";
import React from "react";

const TakeNote = ({ onTakeNoteClick }: TakeNotePropsType) => {
  const createNoteContext = useCreateNote();

  const onListNoteClick = () => {
    createNoteContext.onCheckboxClick();
    onTakeNoteClick();
  };

  const onImageIconClick = () => {
    onTakeNoteClick();
    setTimeout(() => {
      createNoteContext.onImageAddClick();
    }, 100);
  };

  return (
    <div className="d-flex flex-row ">
      <div className="input-group input-group-sm align-middle">
        <input
          type="text"
          className="form-control  border-opacity-75 input-box-border"
          placeholder="写个笔记..."
          aria-label="写个笔记..."
          aria-describedby=""
          style={{
            width: "26rem",
          }}
          onClick={onTakeNoteClick}
        />
        <span
          className="input-group-text bg-white bg-opacity-75"
          id="basic-addon1"
        >
          <Tooltip title={" 新建列表笔记"}>
            <IconButton onClick={onListNoteClick}>
              <LibraryAddCheckOutlinedIcon className="fs-6" />
            </IconButton>
          </Tooltip>
        </span>
        <span
          className="input-group-text bg-white bg-opacity-75"
          id="basic-addon1"
        >
          <Tooltip title={" 新建图片笔记"}>
            <IconButton onClick={onImageIconClick}>
              <PermMediaOutlinedIcon className="fs-6" />
            </IconButton>
          </Tooltip>
        </span>
      </div>
    </div>
  );
};

export default TakeNote;
