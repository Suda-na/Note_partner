import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import { notesApi } from "api/notesApi";
import React from "react";
import { UpdateNoteType } from "notetypes";
import DisplayNotes from "../components/notes/shownotes/DisplayNotes";

const Trash = () => {
  const { pinnedNotes, othersNotes } =
    notesApi.endpoints.getAllNotes.useQueryState(undefined, {
      selectFromResult: ({ data }) => {
        const trashNotes = data?.notes?.filter(
          (note: UpdateNoteType) => note.trashed
        ) || [];

        return {
          pinnedNotes: trashNotes.filter((n: UpdateNoteType) => n.pinned),
          othersNotes: trashNotes.filter(
            (n: UpdateNoteType) => !n.pinned
          ),
        };
      },
    });

  const isEmpty = pinnedNotes.length === 0 && othersNotes.length === 0;

  return (
    <div className="container">
      {pinnedNotes.length > 0 && (
        <>
          <h6 className="pin-heading">已置顶</h6>
          <DisplayNotes notes={pinnedNotes} />
        </>
      )}
      <br />

      {othersNotes.length > 0 && (
        <>
          <h6 className="pin-heading">其他</h6>
          <DisplayNotes notes={othersNotes} />
        </>
      )}

      {isEmpty && (
        <div
          className="d-flex flex-column justify-content-center align-items-center"
          style={{ height: "50vh" }}
        >
          <DeleteOutlinedIcon
            className=""
            style={{ fontSize: "100px", color: "lightgray" }}
          />
          <span style={{ fontSize: "25px", color: "lightgray" }}>
            回收站中没有笔记
          </span>
        </div>
      )}
      <br />
    </div>
  );
};

export default Trash;
