import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import EmptyState from "components/common/EmptyState";
import { notesApi, PaginationParams } from "api/notesApi";
import { createSelector } from "@reduxjs/toolkit";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "redux/store";
import { getOthersNotes, getPinnedNotes } from "utility/reduxutils/noteUtils";
import DisplayNotes from "../components/notes/shownotes/DisplayNotes";
import withNote from "../components/notes/withNote";
import { setLoaderState } from "../redux/global/globalSlice";
import useNoteSearch from "hooks/useNoteSearch";
import useInfiniteScroll from "hooks/useInfiniteScroll";
import GradientCircularProgress from "components/navbar/GradientCircularProgress";
import { NotesStateType } from "notetypes";

// 模块级 memoized selector：避免每次 selectFromResult 调用都用 .filter() 产生新数组引用，
// 只有当 data.notes 引用变化时才重计算，从而避免无谓的重渲染
const selectPinnedNotes = createSelector(
  (data: NotesStateType | undefined) =>
    data?.notes,
  (notes) => (notes ? getPinnedNotes(notes) : [])
);
const selectOthersNotes = createSelector(
  (data: NotesStateType | undefined) =>
    data?.notes,
  (notes) => (notes ? getOthersNotes(notes) : [])
);

const Notes = () => {
  const { isLoading } = notesApi.endpoints.getAllNotes.useQueryState(undefined);
  const dispatch = useDispatch<AppDispatch>();
  const { isSearching, filterNotes } = useNoteSearch();

  const { pinnedNotes: allPinnedNotes, pagination } = notesApi.endpoints.getAllNotes.useQueryState(
    undefined,
    {
      selectFromResult: ({ data }) => ({
        pinnedNotes: selectPinnedNotes(data),
        pagination: data?.pagination,
      }),
    }
  );

  const { othersNotes: allOthersNotes } = notesApi.endpoints.getAllNotes.useQueryState(
    undefined,
    {
      selectFromResult: ({ data }) => ({
        othersNotes: selectOthersNotes(data),
      }),
    }
  );

  // 仅依赖 isLoading，移除 notesCache（缓存每次乐观更新都会变，导致 loader 反复 dispatch）
  useEffect(() => {
    dispatch(setLoaderState(isLoading));
  }, [dispatch, isLoading]);

  const filteredPinnedNotes = useMemo(() => filterNotes(allPinnedNotes), [allPinnedNotes, filterNotes]);
  const filteredOthersNotes = useMemo(() => filterNotes(allOthersNotes), [allOthersNotes, filterNotes]);

  const hasResults = filteredPinnedNotes.length > 0 || filteredOthersNotes.length > 0;

  // 无限滚动：加载更多
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const hasNext = pagination?.hasNext ?? false;

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || !hasNext) return;
    const nextPage = currentPage + 1;
    setIsLoadingMore(true);
    try {
      // 使用 await 等待请求完成，避免竞态条件
      await notesApi.endpoints.getAllNotes.initiate({ page: nextPage } as PaginationParams);
      setCurrentPage(nextPage);
    } catch (error) {
      // 加载更多失败不影响当前页面，仅开发环境记录
      if (process.env.NODE_ENV === 'development') {
        console.error("Failed to load more notes:", error);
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
    <div className="container-fluid">
      {/* 搜索结果计数 */}
      {isSearching && hasResults && (
        <div className="text-muted small mb-2 px-2">
          找到 {filteredPinnedNotes.length + filteredOthersNotes.length} 条匹配笔记
        </div>
      )}

      {filteredPinnedNotes.length > 0 && (
        <>
          <h6 className="pin-heading">已置顶</h6>
          <DisplayNotes notes={filteredPinnedNotes} />
        </>
      )}
      <br />
      {filteredOthersNotes.length > 0 && (
        <>
          <h6 className="pin-heading">其他笔记</h6>
          <DisplayNotes notes={filteredOthersNotes} />
        </>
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

      {/* 空状态：搜索无结果 */}
      {isSearching && !hasResults && (
        <EmptyState
          icon={<SearchOffIcon />}
          title="未找到匹配的笔记"
          description="尝试使用其他关键词搜索"
        />
      )}

      {/* 空状态：没有任何笔记 */}
      {!isSearching && !hasResults && (
        <EmptyState
          icon={<EditNoteOutlinedIcon />}
          title="您还没有笔记"
          description="点击上方输入框开始创建吧"
        />
      )}
    </div>
  );
};

export default withNote(Notes);
