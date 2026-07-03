import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface SnackbarMessage {
  id: string;
  message: string;
  severity: 'success' | 'error' | 'warning' | 'info';
}

interface UiState {
  sidebarOpen: boolean;
  snackbarQueue: SnackbarMessage[];
}

const initialState: UiState = {
  sidebarOpen: true,
  snackbarQueue: [],
};

let snackbarIdCounter = 0;

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setSidebarOpen: (state, action: PayloadAction<boolean>) => {
      state.sidebarOpen = action.payload;
    },
    enqueueSnackbar: (state, action: PayloadAction<{ message: string; severity?: 'success' | 'error' | 'warning' | 'info' }>) => {
      const id = `snackbar-${++snackbarIdCounter}`;
      state.snackbarQueue.push({
        id,
        message: action.payload.message,
        severity: action.payload.severity || 'success',
      });
    },
    dismissSnackbar: (state, action: PayloadAction<string>) => {
      state.snackbarQueue = state.snackbarQueue.filter(msg => msg.id !== action.payload);
    },
    clearSnackbarQueue: (state) => {
      state.snackbarQueue = [];
    },
  },
});

// 兼容旧 API
export const showSnackbar = uiSlice.actions.enqueueSnackbar;
export const hideSnackbar = uiSlice.actions.clearSnackbarQueue;

export const { toggleSidebar, setSidebarOpen, enqueueSnackbar, dismissSnackbar, clearSnackbarQueue } = uiSlice.actions;
export default uiSlice.reducer;
