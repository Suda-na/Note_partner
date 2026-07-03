import { useMemo } from "react";
import { useSearchQuery } from "./useSearchQuery";
import { UpdateNoteType } from "notetypes";

/** 检查笔记是否匹配搜索关键词（标题、内容、清单项内容、标签名、协作者） */
const matchesQuery = (note: UpdateNoteType, query: string): boolean => {
  if (note.title?.toLowerCase().includes(query)) return true;
  if (note.content?.toLowerCase().includes(query)) return true;
  if (note.listItems?.some(item => item.content?.toLowerCase().includes(query))) {
    return true;
  }
  // 搜索标签名
  if (note.labelSet?.some(label => label.labelName?.toLowerCase().includes(query))) {
    return true;
  }
  // 搜索协作者邮箱/姓名
  if (note.collaboratorList?.some(collab =>
    collab.email?.toLowerCase().includes(query) ||
    collab.name?.toLowerCase().includes(query)
  )) {
    return true;
  }
  return false;
};

interface UseNoteSearchResult {
  searchQuery: string;
  trimmedQuery: string;
  isSearching: boolean;
  filterNotes: (notes: UpdateNoteType[]) => UpdateNoteType[];
}

/**
 * 统一的笔记搜索 Hook
 * 从 Redux 获取搜索词，提供 filterNotes 方法过滤笔记列表
 */
const useNoteSearch = (): UseNoteSearchResult => {
  const { searchQuery } = useSearchQuery();
  const trimmedQuery = searchQuery.trim();
  const isSearching = trimmedQuery.length > 0;
  const queryLower = trimmedQuery.toLowerCase();

  const filterNotes = useMemo(() => {
    return (notes: UpdateNoteType[]) => {
      if (!notes) return [];
      if (!isSearching) return notes;
      return notes.filter(note => matchesQuery(note, queryLower));
    };
  }, [isSearching, queryLower]);

  return { searchQuery, trimmedQuery, isSearching, filterNotes };
};

export default useNoteSearch;
