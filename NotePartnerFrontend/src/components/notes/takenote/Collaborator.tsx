import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { Avatar, Chip, Divider, IconButton, Tooltip } from "@mui/material";
import React from "react";
import { useSelector } from "react-redux";
import { RootState } from "redux/store";
import { CollaboratorPropsType } from "../../../types/notetypes";
import zhCN from "i18n/zh-CN";
import { getAvatarUrl } from "api/serviceUtils";

const Collaborator = ({ collaborator, onRemove }: CollaboratorPropsType) => {
  const loggedInUserData = useSelector(
    (state: RootState) => state.auth.authUserData
  );

  const isOwner = loggedInUserData?.email === collaborator?.email;

  // 获取首字母用于头像回退显示
  const getInitials = (name: string) => {
    if (!name) return "?";
    return name.charAt(0).toUpperCase();
  };

  return (
    <>
      <div className="d-flex mb-1 align-items-center">
        <Avatar
          src={getAvatarUrl(collaborator?.profilePicture)}
          className="col-2 me-2"
          sx={{
            width: 40,
            height: 40,
            bgcolor: "gray",
            fontSize: "1.25rem",
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          {getInitials(collaborator?.name || "")}
        </Avatar>
        <div className="d-flex flex-column flex-grow-1">
          <div className="col d-flex align-items-center" style={{ fontSize: "12px", marginTop: "7px", gap: "6px" }}>
            {collaborator?.name}
            {isOwner && (
              <Chip
                label={zhCN.collaborator.owner}
                size="small"
                sx={{ height: "18px", fontSize: "10px", backgroundColor: "#e3f2fd", color: "#1976d2" }}
              />
            )}
            {!isOwner && (
              <Chip
                label={zhCN.collaborator.permissionEditable}
                size="small"
                sx={{ height: "18px", fontSize: "10px", backgroundColor: "#e8f5e9", color: "#2e7d32" }}
              />
            )}
          </div>
          <div className="col" style={{ fontSize: "12px", marginTop: "-1px" }}>
            {collaborator?.email}
          </div>
        </div>
        {!isOwner && onRemove && (
          <Tooltip title="移除协作者">
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(collaborator.email);
              }}
              sx={{ ml: 1 }}
            >
              <CloseOutlinedIcon style={{ fontSize: "16px", color: "#757575" }} />
            </IconButton>
          </Tooltip>
        )}
      </div>
      <Divider
        orientation="horizontal"
        variant="middle"
        textAlign="left"
        sx={{ opacity: 1, borderColor: "lightgray" }}
      />
    </>
  );
};

export default Collaborator;
