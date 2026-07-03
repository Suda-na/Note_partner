import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { Avatar, Chip, Divider, IconButton, Tooltip } from "@mui/material";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { useUpdateNote } from "contexts/hooks/useUpdateNote";
import { CollaboratorPropsType } from "notetypes";
import React, { useState } from "react";
import zhCN from "i18n/zh-CN";
import { getAvatarUrl } from "api/serviceUtils";

interface CollaboratorUpdateProps extends CollaboratorPropsType {
  onRemove?: (email: string) => void;
}

const CollaboratorUpdate = ({ collaborator, onRemove }: CollaboratorUpdateProps) => {
  const updateNoteContext = useUpdateNote();
  const isOwner =
    updateNoteContext?.noteData?.createdBy?.email === collaborator?.email;
  const [confirmOpen, setConfirmOpen] = useState(false);

  // 获取首字母用于头像回退显示
  const getInitials = (name: string) => {
    if (!name) return "?";
    return name.charAt(0).toUpperCase();
  };

  const handleRemoveClick = () => {
    setConfirmOpen(true);
  };

  const handleConfirmRemove = () => {
    setConfirmOpen(false);
    onRemove?.(collaborator?.email);
  };

  return (
    <>
      <div className="d-flex align-items-center mb-1">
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
            {isOwner ? (
              <Chip
                label={zhCN.collaborator.owner}
                size="small"
                sx={{ height: "18px", fontSize: "10px", backgroundColor: "#e3f2fd", color: "#1976d2" }}
              />
            ) : (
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
          <Tooltip title={zhCN.collaborator.removeCollaborator}>
            <IconButton
              onClick={handleRemoveClick}
              size="small"
            >
              <CloseOutlinedIcon fontSize="small" style={{ color: "red" }} />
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

      {/* 移除确认对话框 */}
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
      >
        <DialogTitle>{zhCN.collaborator.removeCollaborator}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {zhCN.collaborator.confirmRemove}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>{zhCN.cancel}</Button>
          <Button onClick={handleConfirmRemove} color="error" variant="contained">
            {zhCN.confirm}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CollaboratorUpdate;
