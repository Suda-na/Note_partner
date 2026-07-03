import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import EmptyState from "components/common/EmptyState";
import { notesApi, PaginationParams } from "api/notesApi";
import React, { useCallback, useMemo, useState } from "react";
import DisplayNotes from "../components/notes/shownotes/DisplayNotes";
import useNoteSearch from "hooks/useNoteSearch";
import useInfiniteScroll from "hooks/useInfiniteScroll";
import GradientCircularProgress from "components/navbar/GradientCircularProgress";

const Archive = () => {
  const { data: archiveData, isLoading } = notesApi.useGetArchiveNotesQuery();
  const { isSearching, filterNotes } = useNoteSearch();

  const filteredNotes = useMemo(() => filterNotes(archiveData?.notes ?? []), [archiveData?.notes, filterNotes]);
  const hasResults = filteredNotes.length > 0;

  // 无限滚动
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const hasNext = archiveData?.pagination?.hasNext ?? false;

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || !hasNext) return;
    const nextPage = currentPage + 1;
    setIsLoadingMore(true);
    try {
      await notesApi.endpoints.getArchiveNotes.initiate({ page: nextPage } as PaginationParams);
      setCurrentPage(nextPage);
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error("Failed to load more archive notes:", error);
      }
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasNext, currentPage]);

  const { sentinelRef } = useInfiniteScroll({
    hasNext,
    isLoading: isLoading || isLoadingMore,
    onLoadMore: handleLoadMore,
  });

  return (
    <div className="container">
      {/* 搜索结果计数 */}
      {isSearching && hasResults && (
        <div className="text-muted small mb-2 px-2">
          找到 {filteredNotes.length} 条匹配笔记
        </div>
      )}

      {hasResults ? (
        <DisplayNotes notes={filteredNotes} />
      ) : isSearching ? (
        <EmptyState
          icon={<SearchOffIcon />}
          title="未找到匹配的笔记"
          description="尝试使用其他关键词搜索"
        />
      ) : (
        <EmptyState
          icon={<ArchiveOutlinedIcon />}
          title="归档的笔记将显示在这里"
          description="归档不会删除笔记，可随时恢复"
        />
      )}

      {/* 无限滚动：加载更多指示器 */}
      {hasNext && !isSearching && (
        <div
          ref={sentinelRef}
          className="d-flex justify-content-center py-3"
          style={{ minHeight: "60px" }}
        >
          {isLoadingMore && <GradientCircularProgress />}
        </div>
      )}

      <br />
    </div>
  );
};

export default Archive;
