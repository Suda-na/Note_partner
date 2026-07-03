import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { authApi } from "api/authApi";
import { foldersApi } from "api/foldersApi";
import { imagesApi } from "api/imagesApi";
import { knowledgeGraphApi } from "api/knowledgeGraphApi";
import { labelsApi } from "api/labelsApi";
import { templateApi } from "api/templateApi";
import { notesApi } from "api/notesApi";
import { usersApi } from "api/usersApi";
import { versionApi } from "api/versionApi";
import { aiApi } from "../api/aiApi";
import authReducer from "./auth/authSlice";
import { authStorageMiddleware } from "./authStorageMiddleware";
import menuReducer from "./global/globalSlice";
import labelReducer from "./labels/labelSlice";
import noteReducer from "./notes/noteSlice";
import userReducer from "./users/usersSlice";
import searchReducer from "./search/searchSlice";
import { searchStorageMiddleware } from "./searchStorageMiddleware";

const store = configureStore({
  reducer: {
    notes: noteReducer,
    labels: labelReducer,
    menus: menuReducer,
    users: userReducer,
    auth: authReducer,
    search: searchReducer,
    [notesApi.reducerPath]: notesApi.reducer,
    [foldersApi.reducerPath]: foldersApi.reducer,
    [labelsApi.reducerPath]: labelsApi.reducer,
    [authApi.reducerPath]: authApi.reducer,
    [usersApi.reducerPath]: usersApi.reducer,
    [imagesApi.reducerPath]: imagesApi.reducer,
    [versionApi.reducerPath]: versionApi.reducer,
    [knowledgeGraphApi.reducerPath]: knowledgeGraphApi.reducer,
    [templateApi.reducerPath]: templateApi.reducer,
    [aiApi.reducerPath]: aiApi.reducer,
  },
  // Adding the api middleware enables caching, invalidation, polling,
  // and other useful features of `rtk-query`.
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .concat(authStorageMiddleware)
      .concat(searchStorageMiddleware)
      .concat(notesApi.middleware)
      .concat(foldersApi.middleware)
      .concat(labelsApi.middleware)
      .concat(authApi.middleware)
      .concat(usersApi.middleware)
      .concat(imagesApi.middleware)
      .concat(versionApi.middleware)
      .concat(knowledgeGraphApi.middleware)
      .concat(templateApi.middleware)
      .concat(aiApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

setupListeners(store.dispatch);

export default store;
