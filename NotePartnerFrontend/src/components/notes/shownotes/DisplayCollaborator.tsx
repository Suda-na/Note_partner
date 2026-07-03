import { Avatar, IconButton, Tooltip } from "@mui/material";
import React from "react";
import { useSelector } from "react-redux";
import { RootState } from "redux/store";
import { DisplayCollaboratorTypes } from "userstypes";
import { getAvatarUrl } from "api/serviceUtils";

const DisplayCollaborator = (props: DisplayCollaboratorTypes) => {
  const { collaborator, onCollabClick } = props;
  const loggedInUserData = useSelector(
    (state: RootState) => state.auth.authUserData
  );

  // 获取首字母用于头像回退显示
  const getInitials = (name: string) => {
    if (!name) return "?";
    return name.charAt(0).toUpperCase();
  };

  if (loggedInUserData?.email === collaborator?.email) return null;

  return (
    <Tooltip
      title={
        <span>
          {collaborator.name}
          <br />
          {collaborator.email}
        </span>
      }
    >
      <IconButton
        onClick={onCollabClick}
        disableRipple
        sx={{
          padding: "4px",
          marginLeft: "-2px",
        }}
      >
        <Avatar
          src={getAvatarUrl(collaborator?.profilePicture)}
          sx={{
            width: 24,
            height: 24,
            bgcolor: "#757575",
            fontSize: "0.75rem",
            fontWeight: 600,
          }}
        >
          {getInitials(collaborator?.name || "")}
        </Avatar>
      </IconButton>
    </Tooltip>
  );
};

export default DisplayCollaborator;
