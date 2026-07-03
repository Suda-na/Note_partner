import { TakeNotePropsType } from "notetypes";
import React from "react";
import "./TakeNote.scss";

const TakeNote = ({ onTakeNoteClick }: TakeNotePropsType) => {
  return (
    <div className="take-note">
      <div className="take-note__trigger" onClick={onTakeNoteClick}>
        <span>写个笔记...</span>
      </div>
    </div>
  );
};

export default TakeNote;