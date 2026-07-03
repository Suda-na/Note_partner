import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import SearchIcon from "@mui/icons-material/Search";
import { Avatar, Divider, IconButton, Tooltip } from "@mui/material";
import useModalCollaboratorCard from "hooks/useModalCollaboratorCard";
import { UpdateCollaboratorType } from "notetypes";
import React from "react";
import zhCN from "i18n/zh-CN";
import { DateTime } from "luxon";
import CollaboratorUpdate from "./CollaboratorUpdate";
import { CollaboratorUser } from "types/collaborator";
import { getAvatarUrl } from "api/serviceUtils";

const formatLastActive = (dateStr?: string) => {
  if (!dateStr) return "";
  const dt = DateTime.fromISO(dateStr);
  if (!dt.isValid) return "";
  const now = DateTime.now();
  const diffDays = now.diff(dt, "days").days;
  if (diffDays < 1) return zhCN.date.today;
  if (diffDays < 2) return zhCN.date.yesterday;
  return dt.toFormat(zhCN.date.format);
};

const CollaboratorUpdateCard = () => {
  const {
    collaboratorArray,
    handleCollaboratorSubmit,
    collaboratorUpdateError,
    handleBackClick,
    handleRemoveCollaborator,
    searchQuery,
    showDropdown,
    filteredUsers,
    hasMoreUsers,
    loadMoreUsers,
    handleSelectUser,
    handleSearchChange,
    handleInputFocus,
    handleInputBlur,
  } = useModalCollaboratorCard();

  return (
    <form onSubmit={handleCollaboratorSubmit}>
      <div
        className="card"
        style={{
          height: "auto",
          width: "min(35rem, calc(100vw - 2rem))",
        }}
      >
        <div className="card-header d-flex" style={{ fontWeight: 600 }}>
          <div style={{ marginLeft: "-8px" }}>
            <Tooltip title={zhCN.collaborator.backToNote}>
              <IconButton onClick={handleBackClick}>
                <ArrowBackRoundedIcon />
              </IconButton>
            </Tooltip>
          </div>
          <span style={{ marginTop: "8px", marginLeft: "2px" }}>
            {zhCN.collaborator.title}
          </span>
        </div>
        <div className="card-body pb-2">
          {/* 已有协作者列表 */}
          {collaboratorArray.length > 0 &&
            collaboratorArray.map((collaborator: UpdateCollaboratorType) => {
              return (
                <div className="mt-2" key={collaborator.email}>
                  <CollaboratorUpdate
                    collaborator={collaborator}
                    onRemove={handleRemoveCollaborator}
                  />
                </div>
              );
            })}

          {/* 搜索选择区域 */}
          <div className="d-flex mb-1 mt-3">
            <PersonAddOutlinedIcon
              className="col-2 me-2 mt-2 fs-2"
              style={{ color: "gray" }}
            />
            <div
              className="input-group input-group-sm mt-2"
              style={{ position: "relative" }}
            >
              <span
                className="input-group-text"
                style={{
                  border: "none",
                  backgroundColor: "transparent",
                  padding: "0 8px",
                }}
              >
                <SearchIcon style={{ color: "gray", fontSize: "18px" }} />
              </span>
              <input
                type="text"
                placeholder={zhCN.collaborator.searchPlaceholder}
                aria-label={zhCN.collaborator.searchAriaLabel}
                className="form-control border-none"
                style={{ border: "none" }}
                value={searchQuery}
                onChange={handleSearchChange}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
              />
              {searchQuery && (
                <span
                  className="input-group-text"
                  style={{
                    border: "none",
                    backgroundColor: "transparent",
                    padding: "0 8px",
                    cursor: "pointer",
                  }}
                  onClick={() => handleSearchChange({ target: { value: "" } } as React.ChangeEvent<HTMLInputElement>)}
                >
                  <CloseOutlinedIcon style={{ color: "gray", fontSize: "16px" }} />
                </span>
              )}

              {/* 下拉列表 */}
              {showDropdown && (
                <div
                  className="dropdown-menu show"
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    maxHeight: "200px",
                    overflowY: "auto",
                    zIndex: 1000,
                    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                    borderRadius: "8px",
                    border: "1px solid #e0e0e0",
                    padding: filteredUsers.length === 0 ? "12px" : undefined,
                    textAlign: filteredUsers.length === 0 ? "center" : undefined,
                  }}
                >
                  {filteredUsers.length > 0 ? (
                    <>
                      {!searchQuery && (
                        <div
                          className="dropdown-header"
                          style={{
                            fontSize: "12px",
                            color: "#757575",
                            fontWeight: 500,
                          }}
                        >
                          {zhCN.collaborator.allAvailableUsers}
                        </div>
                      )}
                      {filteredUsers.map((user: CollaboratorUser) => (
                        <button
                          key={user.email}
                          type="button"
                          className="dropdown-item d-flex align-items-center py-2"
                          style={{ cursor: "pointer" }}
                          onMouseDown={() => handleSelectUser(user)}
                        >
                          <Avatar
                            src={getAvatarUrl(user.profilePicture)}
                            sx={{
                              width: 32,
                              height: 32,
                              bgcolor: "#e3f2fd",
                              color: "#1976d2",
                              fontSize: "14px",
                              fontWeight: "bold",
                              mr: 1,
                              flexShrink: 0,
                            }}
                          >
                            {user.name?.charAt(0)?.toUpperCase() || "?"}
                          </Avatar>
                          <div className="d-flex flex-column flex-grow-1">
                            <span style={{ fontSize: "14px", fontWeight: 500 }}>
                              {user.name}
                            </span>
                            <span style={{ fontSize: "12px", color: "#757575" }}>
                              {user.email}
                            </span>
                          </div>
                          {user.lastActive && (
                            <span style={{ fontSize: "10px", color: "#9e9e9e", whiteSpace: "nowrap", marginLeft: "4px" }}>
                              {zhCN.collaborator.lastActive} {formatLastActive(user.lastActive)}
                            </span>
                          )}
                        </button>
                      ))}
                      {hasMoreUsers && (
                        <button
                          type="button"
                          className="dropdown-item text-center py-2"
                          style={{ cursor: "pointer", color: "#1976d2", fontSize: "13px" }}
                          onMouseDown={(e) => { e.preventDefault(); loadMoreUsers(); }}
                        >
                          {zhCN.collaborator.loadMore}
                        </button>
                      )}
                    </>
                  ) : (
                    searchQuery && (
                      <span style={{ color: "#757575", fontSize: "13px" }}>
                        {zhCN.collaborator.noUsersFound} &quot;{searchQuery}&quot;
                      </span>
                    )
                  )}
                </div>
              )}
            </div>
          </div>

          <Divider
            orientation="horizontal"
            variant="middle"
            textAlign="left"
            sx={{ opacity: 1, borderColor: "lightgray" }}
          />
          <div
            style={{
              marginLeft: "43px",
              marginTop: "-1px",
              marginBottom: "30px",
              fontSize: "13px",
            }}
            className="text-danger"
          >
            {" "}
            {collaboratorUpdateError}
          </div>
        </div>
      </div>
    </form>
  );
};

export default CollaboratorUpdateCard;
