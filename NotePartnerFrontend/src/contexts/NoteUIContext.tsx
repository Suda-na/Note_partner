import { NoteUIContextType } from "global";
import { createContext } from "react";

const defaultNoteUIContext: NoteUIContextType = {
  noteRef: { current: null },
  pinIconRef: { current: null },
  iconsRef: { current: null },
  colorPaletteRef: { current: null },
  imageInputRef: { current: null },
};

const NoteUIContext = createContext<NoteUIContextType>(defaultNoteUIContext);

export default NoteUIContext;
