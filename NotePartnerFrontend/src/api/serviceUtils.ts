export const BASE_URL = "http://localhost:8080";
export const BASE_URL_V1 = BASE_URL + "/api/v1";
export const AUTH_URL = "/auth";
export const NOTE_URL = "/note";
export const LABEL_URL = "/label";
export const USER_URL = "/users";
export const IMAGE_URL = "/images";

export const FETCH_ALL_USERS = USER_URL + "/get";
export const CHECK_USER_URL = "/exist";

export const CHECK_USER_AUTH_URL = "/validate";
export const REGISTER_USER_URL = "/signup";
export const LOGIN_USER_URL = "/login";
export const REFRESH_TOKEN_URL = "/refresh-token";
export const LOGOUT_USER_URL = "/logout";
export const FORGOT_PASSWORD_URL = "/forgot";
export const VERIFY_OTP_URL = "/verify-otp";
export const RESET_PASSWORD_URL = "/reset-password";

export const IMAGE_UPLOAD_URL = "/image";

export const NOTE_FETCH_ALL_URL = "/all";
export const NOTE_FETCH_URL = "/get";
export const NOTE_FETCH_TRASH_URL = NOTE_FETCH_URL + "/trash";
export const NOTE_FETCH_ARCHIVE_URL = NOTE_FETCH_URL + "/archive";
export const CREATE_NOTE_URL = "/create";
export const NOTE_UPDATE_URL = "/update";
export const NOTE_FETCH_BY_REMINDER_URL = NOTE_FETCH_URL + "/reminder";
export const NOTE_DELETE_URL = "/delete";
export const NOTE_UPDATE_ARCHIVE_URL = NOTE_UPDATE_URL + "/archive";
export const NOTE_UPDATE_TRASH_URL = NOTE_UPDATE_URL + "/trash";
export const NOTE_UPDATE_COLOR_URL = NOTE_UPDATE_URL + "/color";
export const NOTE_UPDATE_PIN_URL = NOTE_UPDATE_URL + "/pin";

export const NOTE_FOLDER_URL = "/folder";
export const NOTE_FOLDERS_URL = "/folders";
export const NOTE_FOLDER_MOVE_URL = "/folder/move";
export const NOTE_FOLDER_PATH_URL = "/folder/path";
export const NOTE_MOVE_TO_FOLDER_URL = "/move-folder";
export const NOTE_COLLABORATOR_ADD_URL = "/add/collaborator";
export const NOTE_COLLABORATOR_DELETE_URL = "/delete/collaborator";
export const NOTE_LABEL_ADD_URL = "/add/label";
export const NOTE_LABEL_DELETE_URL = "/delete/label";
export const NOTE_LABEL_NEW_URL = "/add/new/label";

export const LABEL_FETCH_URL = "/all";
export const CREATE_LABEL_URL = "/create";
export const UPDATE_LABEL_URL = "/update";
export const DELETE_LABEL_URL = "/delete";

export const HTTP_METHODS = {
  GET: "GET",
  POST: "POST",
  PUT: "PUT",
  DELETE: "DELETE",
  PATCH: "PATCH",
  OPTIONS: "OPTIONS",
  HEAD: "HEAD",
};

/**
 * 将相对路径的头像 URL 拼接为完整 URL
 * 管理端同源可直接用相对路径，用户端跨域需要拼接 BASE_URL
 */
export const getAvatarUrl = (profilePicture: string | null | undefined): string | undefined => {
  if (!profilePicture) return undefined;
  // 已经是完整 URL 则直接返回
  if (profilePicture.startsWith("http://") || profilePicture.startsWith("https://")) {
    return profilePicture;
  }
  // 相对路径拼接 BASE_URL
  return `${BASE_URL}${profilePicture}`;
};
