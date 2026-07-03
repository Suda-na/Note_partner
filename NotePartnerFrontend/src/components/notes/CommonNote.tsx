import TakeNote from "components/notes/takenote/TakeNote";
import TakeNoteDetails from "components/notes/takenote/TakeNoteDetails";
import CreateNoteProvider from "contexts/providers/CreateNoteProvider";
import { useTakeNoteActive } from "hooks/useTakeNoteActive";
import { useCreateNote } from "contexts/hooks/useCreateNote";

import { CommonNoteProps } from "notetypes";
import React, { ReactNode } from "react";

/** 内容组件：负责在打开创建笔记时重置表单 */
const NoteFormArea = () => {
  const { isTakeNoteActive, toggleTakeNoteActive } = useTakeNoteActive();
  const { resetNoteData } = useCreateNote();

  const handleOpenForm = () => {
    resetNoteData();
    toggleTakeNoteActive();
  };

  return (
    <div
      className="d-flex justify-content-center px-3 mx-auto mt-4 mb-3"
      style={{ width: "35rem" }}
    >
      {isTakeNoteActive ? (
        <TakeNote onTakeNoteClick={handleOpenForm} />
      ) : (
        <TakeNoteDetails toggleTakeNoteActive={toggleTakeNoteActive} />
      )}
    </div>
  );
};

const CommonNote = ({ children }: CommonNoteProps): ReactNode => {
  return (
    <div className="d-flex flex-column">
      <CreateNoteProvider>
        <NoteFormArea />
      </CreateNoteProvider>
      <div className="d-flex">{children}</div>
    </div>
  );
};

export default CommonNote;
