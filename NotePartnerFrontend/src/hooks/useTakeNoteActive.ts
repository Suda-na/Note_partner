import { useMemo, useState } from "react";

export const useTakeNoteActive = () => {
  const [isTakeNoteActive, setIsTakeNoteActive] = useState<boolean>(true);

  const toggleTakeNoteActive = () => {
    setIsTakeNoteActive((prev) => !prev);
  };

  const takeNoteMemo = useMemo(
    () => ({
      isTakeNoteActive,
      toggleTakeNoteActive,
    }),
    [isTakeNoteActive]
  );

  return takeNoteMemo;
};
