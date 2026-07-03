import { useUpdateNote } from "contexts/hooks/useUpdateNote";
import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { RootState } from "redux/store";
import useAutoResizeTextArea from "./useAutoResizeTextArea";
import useCardTypeActive from "./useCardTypeActive";
import useColor from "./useColor";

const useModalNoteCard = () => {
  const updateNoteContext = useUpdateNote();
  // 直接使用 context 的数据，移除本地镜像 state 与同步 useEffect，
  // 避免一次 noteData 变化引发两层渲染（context → 本地 state → 子组件）
  const noteData = updateNoteContext?.noteData;
  const isListNote = updateNoteContext?.isListNote;
  const isUpdateCardActive = updateNoteContext?.isUpdateCardActive;
  const colorPaletteRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const iconsRef = useRef<HTMLDivElement>(null);
  const pinIconRef = useRef<HTMLDivElement>(null);
  const loggedInUserData = useSelector(
    (state: RootState) => state.auth.authUserData
  );
  const isOpenMoreTooltip = updateNoteContext?.isOpenMoreTooltip;
  const activeMenu = useSelector((state: RootState) => state.menus.activeMenu);
  const { activeCard, changeActiveCard } = useCardTypeActive();

  const {
    isOpenColorTooltip,
    handleColorTooltipClose,
    handleColorTooltipOpen,
  } = useColor();

  const onModalPinClick = updateNoteContext?.onModalPinClick;

  // 自动调整 textarea 高度，与新建笔记保持一致
  const { textareaRef, handleContentChange } = useAutoResizeTextArea(
    updateNoteContext.handleChange
  );

  // 当编辑卡片打开且笔记内容加载后，重新调整 textarea 高度
  useEffect(() => {
    if (isUpdateCardActive && textareaRef.current && noteData?.content) {
      const textarea = textareaRef.current;
      textarea.style.height = "auto";
      textarea.style.height = textarea.scrollHeight + "px";
    }
  }, [isUpdateCardActive, noteData?.content, textareaRef]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      const palette = colorPaletteRef.current;
      const isClickInsidePalette = palette?.contains(target);
      if (!isClickInsidePalette) {
        if (palette?.classList.contains("show")) {
          palette.classList.remove("show");
        }
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [colorPaletteRef]);

  return {
    activeCard,
    updateNoteContext,
    changeActiveCard,
    noteRef,
    noteData,
    loggedInUserData,
    onModalPinClick,
    iconsRef,
    pinIconRef,
    isListNote,
    isUpdateCardActive,
    activeMenu,
    colorPaletteRef,
    handleColorTooltipClose,
    handleColorTooltipOpen,
    isOpenColorTooltip,
    isOpenMoreTooltip,
    textareaRef,
    handleContentChange,
  };
};

export default useModalNoteCard;
