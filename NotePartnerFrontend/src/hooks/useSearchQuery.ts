import { useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { AppDispatch } from '../redux/store';
import {
  setSearchQuery,
  clearSearchQuery,
  addSearchHistory,
  removeSearchHistory,
  clearSearchHistory,
  selectSearchQuery,
  selectSearchHistory,
} from '../redux/search/searchSlice';

export const useSearchQuery = () => {
  const dispatch = useDispatch<AppDispatch>();
  const searchQuery = useSelector(selectSearchQuery);
  const searchHistory = useSelector(selectSearchHistory);

  const updateSearchQuery = useCallback(
    (query: string) => {
      dispatch(setSearchQuery(query));
    },
    [dispatch]
  );

  const clearQuery = useCallback(() => {
    dispatch(clearSearchQuery());
  }, [dispatch]);

  const addToHistory = useCallback(
    (query: string) => {
      dispatch(addSearchHistory(query));
    },
    [dispatch]
  );

  const removeFromHistory = useCallback(
    (query: string) => {
      dispatch(removeSearchHistory(query));
    },
    [dispatch]
  );

  const clearHistory = useCallback(() => {
    dispatch(clearSearchHistory());
  }, [dispatch]);

  return {
    searchQuery,
    searchHistory,
    updateSearchQuery,
    clearQuery,
    addToHistory,
    removeFromHistory,
    clearHistory,
  };
};

export default useSearchQuery;
