import React, { forwardRef, useEffect, useImperativeHandle } from "react";
import { EditorContent } from "@tiptap/react";
import { Alert, Box, Chip, CircularProgress } from "@mui/material";
import {
  useYjsCollaboration,
  CollaboratorInfo,
} from "hooks/useYjsCollaboration";
import { UserDetailsType } from "userstypes";
import "./CollaborativeEditor.scss";

export interface CollaborativeEditorStatus {
  isConnected: boolean;
  onlineUsers: CollaboratorInfo[];
  tokenError?: string | null;
}

export interface CollaborativeEditorHandle {
  replaceContent: (text: string) => void;
}

interface CollaborativeEditorProps {
  commonNoteId: number | null | undefined;
  user: UserDetailsType | null | undefined;
  initialContent: string;
  enabled: boolean;
  readOnly?: boolean;
  onChange: (text: string) => void;
  onStatusChange?: (status: CollaborativeEditorStatus) => void;
  placeholder?: string;
  backgroundColor?: string;
}

const CollaborativeEditor = forwardRef<CollaborativeEditorHandle, CollaborativeEditorProps>(
  (
    {
      commonNoteId,
      user,
      initialContent,
      enabled,
      readOnly = false,
      onChange,
      onStatusChange,
      placeholder = "写个笔记...",
      backgroundColor = "transparent",
    },
    ref
  ) => {
    const { editor, isConnected, onlineUsers, tokenError, isReady, replaceContent } =
      useYjsCollaboration({
        commonNoteId,
        user,
        initialContent,
        enabled,
        readOnly,
        onChange,
      });

    useImperativeHandle(ref, () => ({ replaceContent }), [replaceContent]);

    useEffect(() => {
      onStatusChange?.({ isConnected, onlineUsers, tokenError });
    }, [isConnected, onlineUsers, tokenError, onStatusChange]);

  if (!enabled || !commonNoteId) {
    return (
      <Box
        className="collaborative-editor collaborative-editor--readonly"
        sx={{ backgroundColor }}
      >
        <div className="ProseMirror">{initialContent || placeholder}</div>
      </Box>
    );
  }

  if (!isReady) {
    return (
      <Box
        className="collaborative-editor"
        sx={{
          backgroundColor,
          display: "flex",
          alignItems: "center",
          minHeight: "38px",
        }}
      >
        <CircularProgress size={16} sx={{ mr: 1 }} />
        <Chip size="small" label="加载编辑器..." variant="outlined" />
      </Box>
    );
  }

  return (
    <Box className="collaborative-editor" sx={{ backgroundColor }}>
      {tokenError && (
        <Alert severity="warning" sx={{ py: 0, px: 1, mb: 0.5, fontSize: 12 }}>
          协作连接失败：{tokenError}
        </Alert>
      )}
      <EditorContent editor={editor} />
    </Box>
  );
});

CollaborativeEditor.displayName = "CollaborativeEditor";

export default CollaborativeEditor;
