import NoteCard from "components/notes/shownotes/NoteCard";
import UpdateNoteProvider from "contexts/providers/UpdateNoteProvider";
import { NotesPropsType } from "notetypes";
import React from "react";
import { useSelector } from "react-redux";
import { RootState } from "redux/store";

const DisplayNotes = ({ notes }: NotesPropsType) => {
  const isGridView = useSelector((state: RootState) => state.menus.isGridView);

  return (
    <div className={isGridView ? "note-grid" : "note-list"}>
      {notes?.map((noteCard, i) => {
        return (
          <div
            key={noteCard.id}
            style={{ animationDelay: `${Math.min(i * 50, 1000)}ms` }}
          >
            <UpdateNoteProvider noteCardValues={noteCard}>
              <NoteCard />
            </UpdateNoteProvider>
          </div>
        );
      })}
    </div>
  );
};

export default DisplayNotes;
