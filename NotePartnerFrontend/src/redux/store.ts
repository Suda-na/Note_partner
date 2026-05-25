import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { authApi } from "api/authApi";
import { imagesApi } from "api/imagesApi";
import { labelsApi } from "api/labelsApi";
import { notesApi } from "api/notesApi";
import { usersApi } from "api/usersApi";
import authReducer from "./auth/authSlice";
import menuReducer from "./global/globalSlice";
import labelReducer from "./labels/labelSlice";
import noteReducer from "./notes/noteSlice";
import userReducer from "./users/usersSlice";

const store = configureStore({
  reducer: {
    notes: noteReducer,
    labels: labelReducer,
    menus: menuReducer,
    users: userReducer,
    auth: authReducer,
    [notesApi.reducerPath]: notesApi.reducer,
    [labelsApi.reducerPath]: labelsApi.reducer,
    [authApi.reducerPath]: authApi.reducer,
    [usersApi.reducerPath]: usersApi.reducer,
    [imagesApi.reducerPath]: imagesApi.reducer,
  },
  // Adding the api middleware enables caching, invalidation, polling,
  // and other useful features of `rtk-query`.
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .concat(notesApi.middleware)
      .concat(labelsApi.middleware)
      .concat(authApi.middleware)
      .concat(usersApi.middleware)
      .concat(imagesApi.middleware),

  // middleware: (getDefaultMiddleware) =>
  //   getDefaultMiddleware().concat(authMiddleware),
  // devTools: process.env.NODE_ENV !== "production",
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

setupListeners(store.dispatch);

export default store;
