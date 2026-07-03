import { useUpdateNote } from "contexts/hooks/useUpdateNote";
import React from "react";
import { NoteCardType } from "utility/miscsUtils";
import CollaboratorUpdateCard from "../updatenote/CollaboratorUpdateCard";
import LabelUpdateCard from "../updatenote/LabelUpdateCard";
import NoteUpdateCard from "../updatenote/NoteUpdateCard";

// MUI Modal 要求 children 能持有 ref，使用 forwardRef 包装。
// 添加 tabIndex={0} 确保 FocusTrap 总有可聚焦元素，避免 MUI 焦点警告。
// 注意：协作者变更的 WebSocket 监听已移至 useNoteCard（NoteCard 层级），
// 确保列表页卡片也能实时更新，无需依赖 Modal 打开状态。
const ModalNoteCard = React.forwardRef<HTMLElement>((_, ref) => {
  const updateNoteContext = useUpdateNote();

  return (
    <div ref={ref as React.RefObject<HTMLDivElement>} tabIndex={-1}>
      {NoteCardType.NOTE === updateNoteContext?.activeCard && (
        <NoteUpdateCard />
      )}
      {NoteCardType.COLLABORATOR === updateNoteContext?.activeCard && (
        <CollaboratorUpdateCard />
      )}
      {NoteCardType.LABEL === updateNoteContext?.activeCard && (
        <LabelUpdateCard />
      )}
    </div>
  );
});

ModalNoteCard.displayName = "ModalNoteCard";

export default ModalNoteCard;
