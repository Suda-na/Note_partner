import { useCallback, useMemo, useState } from "react";
import { NoteCardType } from "../utility/miscsUtils";

const useCardTypeActive = () => {
  const [activeCard, setActiveCard] = useState<NoteCardType>(NoteCardType.NOTE);

  // 用 useCallback 稳定引用，避免 activeCard 变化时产生新函数引用
  // 进而连锁触发下游 useEffect 重注册监听器
  const changeActiveCard = useCallback((cardType: NoteCardType) => {
    setActiveCard(cardType);
  }, []);

  const cardTypeMemo = useMemo(
    () => ({
      activeCard,
      changeActiveCard,
    }),
    [activeCard, changeActiveCard]
  );

  return cardTypeMemo;
};

export default useCardTypeActive;
