import { Middleware } from "@reduxjs/toolkit";
import {
  addSearchHistory,
  removeSearchHistory,
  clearSearchHistory,
} from "./search/searchSlice";

const SEARCH_HISTORY_KEY = "searchHistory";

const searchActionTypes: readonly string[] = [
  addSearchHistory.type,
  removeSearchHistory.type,
  clearSearchHistory.type,
] as const;

export const searchStorageMiddleware: Middleware = (store) => (next) => (action) => {
  const result = next(action);

  if (typeof action === "object" && action !== null && "type" in action) {
    const typedAction = action as { type: string };

    if (searchActionTypes.includes(typedAction.type)) {
      try {
        const searchState = store.getState().search;
        localStorage.setItem(
          SEARCH_HISTORY_KEY,
          JSON.stringify(searchState.searchHistory)
        );
      } catch {
        // 忽略存储错误
      }

      if (typedAction.type === clearSearchHistory.type) {
        try {
          localStorage.removeItem(SEARCH_HISTORY_KEY);
        } catch {
          // 忽略
        }
      }
    }
  }

  return result;
};
