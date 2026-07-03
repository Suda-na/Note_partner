import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface SearchState {
  searchQuery: string;
  searchHistory: string[];
  maxHistoryItems: number;
}

const loadInitialHistory = (): string[] => {
  try {
    const stored = localStorage.getItem("searchHistory");
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // 忽略解析错误
  }
  return [];
};

const initialState: SearchState = {
  searchQuery: "",
  searchHistory: loadInitialHistory(),
  maxHistoryItems: 10,
};

const searchSlice = createSlice({
  name: "search",
  initialState,
  reducers: {
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    clearSearchQuery(state) {
      state.searchQuery = "";
    },
    addSearchHistory(state, action: PayloadAction<string>) {
      const query = action.payload.trim();
      if (!query) return;

      // 移除重复项
      state.searchHistory = state.searchHistory.filter((item) => item !== query);

      // 添加到开头
      state.searchHistory.unshift(query);

      // 限制历史记录数量
      if (state.searchHistory.length > state.maxHistoryItems) {
        state.searchHistory = state.searchHistory.slice(0, state.maxHistoryItems);
      }
    },
    removeSearchHistory(state, action: PayloadAction<string>) {
      state.searchHistory = state.searchHistory.filter((item) => item !== action.payload);
    },
    clearSearchHistory(state) {
      state.searchHistory = [];
    },
  },
});

export const {
  setSearchQuery,
  clearSearchQuery,
  addSearchHistory,
  removeSearchHistory,
  clearSearchHistory,
} = searchSlice.actions;

export default searchSlice.reducer;

// Selectors
export const selectSearchQuery = (state: { search: SearchState }) => state.search.searchQuery;
export const selectSearchHistory = (state: { search: SearchState }) => state.search.searchHistory;
