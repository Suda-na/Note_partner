import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface HoveredNoteContextType {
  hoveredNoteId: number | null;
  setHoveredNoteId: (id: number | null) => void;
  /** 键盘选中的笔记 ID（通过上下箭头选择） */
  selectedNoteId: number | null;
  setSelectedNoteId: (id: number | null) => void;
  /** 选中上一个笔记 */
  selectPrevNote: () => void;
  /** 选中下一个笔记 */
  selectNextNote: () => void;
  /** 获取当前有效操作的笔记 ID（优先鼠标悬停，其次键盘选中） */
  getActiveNoteId: () => number | null;
}

const HoveredNoteContext = createContext<HoveredNoteContextType>({
  hoveredNoteId: null,
  setHoveredNoteId: () => {},
  selectedNoteId: null,
  setSelectedNoteId: () => {},
  selectPrevNote: () => {},
  selectNextNote: () => {},
  getActiveNoteId: () => null,
});

/** 获取页面中所有可见笔记卡片的 ID 列表 */
const getVisibleNoteIds = (): number[] => {
  const cards = document.querySelectorAll('[data-note-id]');
  return Array.from(cards)
    .map((el) => Number(el.getAttribute('data-note-id')))
    .filter((id) => !isNaN(id));
};

/** 将指定笔记卡片滚动到可视区域 */
const scrollNoteIntoView = (noteId: number) => {
  const card = document.querySelector(`[data-note-id="${noteId}"]`);
  if (card) {
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
};

export const HoveredNoteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hoveredNoteId, setHoveredNoteId] = useState<number | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);

  // 在 document 上使用事件委托追踪所有 [data-note-id] 卡片的 hover
  // 避免单个容器 ref 被多个 DisplayNotes 互相覆盖的问题
  useEffect(() => {
    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const noteCard = target.closest('[data-note-id]') as HTMLElement | null;
      if (noteCard) {
        const noteId = Number(noteCard.getAttribute('data-note-id'));
        if (!isNaN(noteId)) {
          setHoveredNoteId(noteId);
          setSelectedNoteId(null);
        }
      }
    };

    const handleMouseOut = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const relatedTarget = e.relatedTarget as HTMLElement | null;
      const noteCard = target.closest('[data-note-id]') as HTMLElement | null;

      if (noteCard) {
        const movedToOtherCard = relatedTarget?.closest('[data-note-id]') as HTMLElement | null;
        const currentNoteId = noteCard.getAttribute('data-note-id');
        const targetNoteId = movedToOtherCard?.getAttribute('data-note-id');

        if (currentNoteId !== targetNoteId) {
          setHoveredNoteId(null);
        }
      }
    };

    document.addEventListener('mouseover', handleMouseOver);
    document.addEventListener('mouseout', handleMouseOut);
    return () => {
      document.removeEventListener('mouseover', handleMouseOver);
      document.removeEventListener('mouseout', handleMouseOut);
    };
  }, []);

  const selectPrevNote = useCallback(() => {
    const ids = getVisibleNoteIds();
    if (ids.length === 0) return;
    const currentId = selectedNoteId ?? hoveredNoteId;
    let targetId: number;
    if (currentId == null) {
      targetId = ids[ids.length - 1]!;
    } else {
      const idx = ids.indexOf(currentId);
      const prevIdx = idx <= 0 ? ids.length - 1 : idx - 1;
      targetId = ids[prevIdx]!;
    }
    setSelectedNoteId(targetId);
    scrollNoteIntoView(targetId);
  }, [selectedNoteId, hoveredNoteId]);

  const selectNextNote = useCallback(() => {
    const ids = getVisibleNoteIds();
    if (ids.length === 0) return;
    const currentId = selectedNoteId ?? hoveredNoteId;
    let targetId: number;
    if (currentId == null) {
      targetId = ids[0]!;
    } else {
      const idx = ids.indexOf(currentId);
      const nextIdx = idx >= ids.length - 1 ? 0 : idx + 1;
      targetId = ids[nextIdx]!;
    }
    setSelectedNoteId(targetId);
    scrollNoteIntoView(targetId);
  }, [selectedNoteId, hoveredNoteId]);

  const getActiveNoteId = useCallback(() => {
    return hoveredNoteId ?? selectedNoteId;
  }, [hoveredNoteId, selectedNoteId]);

  return (
    <HoveredNoteContext.Provider value={{
      hoveredNoteId,
      setHoveredNoteId,
      selectedNoteId,
      setSelectedNoteId,
      selectPrevNote,
      selectNextNote,
      getActiveNoteId,
    }}>
      {children}
    </HoveredNoteContext.Provider>
  );
};

export const useHoveredNote = () => useContext(HoveredNoteContext);

export default HoveredNoteContext;
