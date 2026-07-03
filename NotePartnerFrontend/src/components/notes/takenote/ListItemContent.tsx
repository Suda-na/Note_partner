import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { Checkbox, IconButton, TextField } from "@mui/material";
import { ListItemType } from "notetypes";
import React, { KeyboardEvent, useRef } from "react";

type ListItemContentProps = {
  listItems: ListItemType[];
  color: string;
  onAddListItem: () => void;
  onRemoveListItem: (index: number) => void;
  onToggleListItem: (index: number) => void;
  onChangeListItem: (index: number, content: string) => void;
  readOnly?: boolean;
};

const ListItemContent = ({
  listItems,
  color,
  onAddListItem,
  onRemoveListItem,
  onToggleListItem,
  onChangeListItem,
  readOnly = false,
}: ListItemContentProps) => {
  const lastInputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>, index: number) => {
    const item = listItems[index];
    if (!item) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (item.content.trim() !== "" || index === listItems.length - 1) {
        onAddListItem();
        setTimeout(() => {
          lastInputRef.current?.focus();
        }, 0);
      }
    } else if (e.key === "Backspace" && item.content === "" && listItems.length > 1) {
      e.preventDefault();
      onRemoveListItem(index);
    }
  };

  return (
    <div style={{ width: "100%" }}>
      {listItems.map((item, index) => (
        <div
          key={index}
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: "2px",
          }}
        >
          <Checkbox
            checked={item.done}
            disabled={readOnly}
            onChange={() => onToggleListItem(index)}
            size="small"
            sx={{
              padding: "4px",
              color: "#5f6368",
              "&.Mui-checked": { color: "#5f6368" },
              cursor: readOnly ? "default" : "pointer",
            }}
          />
          <TextField
            variant="standard"
            fullWidth
            placeholder="列表项..."
            value={item.content}
            disabled={readOnly}
            onChange={(e) => onChangeListItem(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(e as KeyboardEvent<HTMLInputElement>, index)}
            inputRef={index === listItems.length - 1 ? lastInputRef : null}
            InputProps={{
              disableUnderline: true,
              readOnly: readOnly,
              style: {
                fontSize: "14px",
                textDecoration: item.done ? "line-through" : "none",
                color: item.done ? "#9aa0a6" : "#202124",
                backgroundColor: color,
                cursor: readOnly ? "default" : "text",
              },
            }}
            sx={{ marginLeft: "4px" }}
          />
          {!readOnly && listItems.length > 1 && (
            <IconButton
              size="small"
              onClick={() => onRemoveListItem(index)}
              sx={{ padding: "2px" }}
            >
              <CloseIcon sx={{ fontSize: "16px", color: "#5f6368" }} />
            </IconButton>
          )}
        </div>
      ))}
      {!readOnly && (
        <div style={{ display: "flex", alignItems: "center", marginTop: "4px" }}>
          <IconButton
            size="small"
            onClick={onAddListItem}
            sx={{ padding: "4px" }}
          >
            <AddIcon sx={{ fontSize: "18px", color: "#5f6368" }} />
          </IconButton>
          <span style={{ fontSize: "13px", color: "#5f6368", marginLeft: "4px" }}>
            添加列表项
          </span>
        </div>
      )}
    </div>
  );
};

export default ListItemContent;
