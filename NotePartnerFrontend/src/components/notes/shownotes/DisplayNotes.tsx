import NoteCard from "components/notes/shownotes/NoteCard";
import UpdateNoteProvider from "contexts/providers/UpdateNoteProvider";
import { NotesPropsType } from "notetypes";
import React from "react";
import { useSelector } from "react-redux";
import { RootState } from "redux/store";

const DisplayNotes = ({ notes }: NotesPropsType) => {
  const isGridView = useSelector((state: RootState) => state.menus.isGridView);

  return (
    <div className={isGridView ? "d-flex flex-wrap" : "d-flex flex-column align-items-center"}>
      {notes?.map((noteCard) => {
        return (
          <div
            className={isGridView ? "p-2 g-col-2" : "p-2 w-100"}
            style={isGridView ? {} : { maxWidth: "600px" }}
            key={noteCard.id}
          >
            <UpdateNoteProvider noteCardValues={noteCard}>
              <NoteCard key={noteCard.id} />
            </UpdateNoteProvider>
          </div>
        );
      })}
    </div>
  );
};

export default DisplayNotes;
