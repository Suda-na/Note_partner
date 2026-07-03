import FolderIcon from "@mui/icons-material/Folder";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import {
  IconButton,
  Popover,
  Tooltip,
} from "@mui/material";
import { foldersApi } from "api/foldersApi";
import { NoteFolderTreeType } from "notetypes";
import React, { useState } from "react";

interface FolderSelectorProps {
  currentFolderId?: number;
  onSelect: (folderId: number | undefined) => void;
  icon?: React.ReactNode;
  tooltip?: string;
}

const flatten = (
  nodes: NoteFolderTreeType[],
  depth = 0,
  result: Array<{ folder: NoteFolderTreeType; depth: number }> = []
): Array<{ folder: NoteFolderTreeType; depth: number }> => {
  nodes.forEach((node) => {
    result.push({ folder: node, depth });
    if (node.children) {
      flatten(node.children, depth + 1, result);
    }
  });
  return result;
};

const FolderSelector: React.FC<FolderSelectorProps> = ({
  currentFolderId,
  onSelect,
  icon,
  tooltip = "移动到目录",
}) => {
  const { data: folderTree = [] } = foldersApi.useGetFolderTreeQuery();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const flatFolders = flatten(folderTree);

  const handleOpen = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    setAnchorEl(e.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleSelect = (folderId: number | undefined) => {
    onSelect(folderId);
    handleClose();
  };

  return (
    <>
      <Tooltip title={tooltip}>
        <IconButton type="button" size="small" onClick={handleOpen}>
          {icon ?? <FolderIcon fontSize="small" />}
        </IconButton>
      </Tooltip>
      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
      >
        <div
          style={{
            minWidth: 220,
            maxHeight: 360,
            overflowY: "auto",
            padding: "6px 0",
          }}
        >
          <button
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              width: "100%",
              padding: "8px 14px",
              border: "none",
              background:
                currentFolderId === undefined ? "rgba(47, 128, 237, 0.08)" : "transparent",
              cursor: "pointer",
              textAlign: "left",
              fontSize: 13,
              color: currentFolderId === undefined ? "#2F80ED" : "#6B6B6B",
              fontWeight: currentFolderId === undefined ? 500 : 400,
              transition: "all 150ms ease",
            }}
            onMouseEnter={(e) => {
              if (currentFolderId !== undefined) {
                (e.currentTarget as HTMLButtonElement).style.background = "rgba(55, 53, 47, 0.04)";
              }
            }}
            onMouseLeave={(e) => {
              if (currentFolderId !== undefined) {
                (e.currentTarget as HTMLButtonElement).style.background = "transparent";
              }
            }}
            onClick={() => handleSelect(undefined)}
          >
            <FolderIcon fontSize="small" style={{ color: "#9E9E9E" }} />
            <span>无目录</span>
          </button>
          {flatFolders.map(({ folder, depth }) => {
            const isActive = currentFolderId === folder.id;
            return (
              <button
                key={folder.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  width: "100%",
                  padding: "8px 14px",
                  paddingLeft: `${14 + depth * 18}px`,
                  border: "none",
                  background: isActive ? "rgba(47, 128, 237, 0.08)" : "transparent",
                  cursor: "pointer",
                  textAlign: "left",
                  fontSize: 13,
                  color: isActive ? "#2F80ED" : "#6B6B6B",
                  fontWeight: isActive ? 500 : 400,
                  transition: "all 150ms ease",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLButtonElement).style.background = "rgba(55, 53, 47, 0.04)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                  }
                }}
                onClick={() => handleSelect(folder.id)}
              >
                {isActive ? (
                  <FolderOpenIcon fontSize="small" style={{ color: "#2F80ED" }} />
                ) : (
                  <FolderIcon fontSize="small" style={{ color: "#F6BF3B" }} />
                )}
                <span>{folder.name}</span>
              </button>
            );
          })}
          {flatFolders.length === 0 && (
            <div
              style={{
                padding: "12px 14px",
                fontSize: 12,
                color: "#9E9E9E",
                textAlign: "center",
              }}
            >
              暂无目录
            </div>
          )}
        </div>
      </Popover>
    </>
  );
};

export default FolderSelector;
