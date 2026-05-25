import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import { notesApi } from "api/notesApi";
import React from "react";
import DisplayNotes from "../components/notes/shownotes/DisplayNotes";
import withNote from "../components/notes/withNote";
import { UpdateNoteType } from "notetypes";

const Reminder = () => {
  const { data: notesCache } = notesApi.endpoints.getAllNotes.useQueryState(
    undefined
  );

  const { pinnedNotes, archivedNotes, othersNotes } =
    notesApi.endpoints.getAllNotes.useQueryState(undefined, {
      selectFromResult: ({ data }) => {
        const reminderNotes = data?.notes?.filter(
          (note: UpdateNoteType) =>
            note.reminder !== null &&
            note.reminder !== undefined &&
            note.reminder !== ""
        ) || [];

        return {
          pinnedNotes: reminderNotes.filter((n: UpdateNoteType) => n.pinned),
          archivedNotes: reminderNotes.filter((n: UpdateNoteType) => n.archived),
          othersNotes: reminderNotes.filter(
            (n: UpdateNoteType) => !n.pinned && !n.archived && !n.trashed
          ),
        };
      },
    });

  const isEmpty =
    pinnedNotes.length === 0 &&
    archivedNotes.length === 0 &&
    othersNotes.length === 0;

  return (
    <div className="container">
      {pinnedNotes.length > 0 && (
        <>
          <h6 className="pin-heading">已置顶</h6>
          <DisplayNotes notes={pinnedNotes} />
        </>
      )}
      <br />

      {archivedNotes.length > 0 && (
        <>
          <h6 className="pin-heading">归档</h6>
          <DisplayNotes notes={archivedNotes} />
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
          <NotificationsActiveOutlinedIcon
            style={{ fontSize: "100px", color: "lightgray" }}
          />
          <span style={{ fontSize: "25px", color: "lightgray" }}>
            带提醒的笔记将显示在这里
          </span>
        </div>
      )}
    </div>
  );
};

export default withNote(Reminder);
