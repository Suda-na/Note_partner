import { useCallback, useEffect, useRef } from "react";

interface UseInfiniteScrollOptions {
  /** 是否还有更多数据可加载 */
  hasNext: boolean;
  /** 是否正在加载 */
  isLoading: boolean;
  /** 加载更多的回调 */
  onLoadMore: () => void;
  /** 触发距离阈值（像素），默认 200px */
  threshold?: number;
}

/**
 * 无限滚动 Hook
 * 使用 IntersectionObserver 监听哨兵元素，当接近底部时触发加载更多
 */
const useInfiniteScroll = ({
  hasNext,
  isLoading,
  onLoadMore,
  threshold = 200,
}: UseInfiniteScrollOptions) => {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  const observerCallback = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [entry] = entries;
      if (entry?.isIntersecting && hasNext && !isLoading) {
        onLoadMoreRef.current();
      }
    },
    [hasNext, isLoading]
  );

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(observerCallback, {
      rootMargin: `${threshold}px`,
    });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [observerCallback, threshold]);

  return { sentinelRef };
};

export default useInfiniteScroll;
