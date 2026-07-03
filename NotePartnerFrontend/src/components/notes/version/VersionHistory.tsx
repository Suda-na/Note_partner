import React, { useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Paper,
  Tooltip,
  Typography,
} from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import RestoreIcon from "@mui/icons-material/Restore";
import CloseIcon from "@mui/icons-material/Close";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import { DateTime } from "luxon";
import {
  NoteVersion,
  useGetVersionHistoryQuery,
  useGetVersionQuery,
  useRollbackToVersionMutation,
} from "api/versionApi";

interface VersionHistoryProps {
  noteId: number;
  currentContent?: string;
  currentTitle?: string;
  onRestore?: (version: NoteVersion) => void;
}

const VersionHistory: React.FC<VersionHistoryProps> = ({
  noteId,
  currentContent,
  currentTitle,
  onRestore,
}) => {
  const [open, setOpen] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<NoteVersion | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 10;

  const { data: versionHistory, isLoading } = useGetVersionHistoryQuery(
    { noteId, page, size: pageSize },
    { skip: !open }
  );

  const { data: versionDetail, isLoading: isLoadingDetail } = useGetVersionQuery(
    { noteId, versionNumber: selectedVersion?.versionNumber ?? 0 },
    { skip: !selectedVersion }
  );

  const [rollbackToVersion, { isLoading: isRollingBack }] = useRollbackToVersionMutation();

  const handleOpen = () => {
    setOpen(true);
    setPage(0);
    setSelectedVersion(null);
  };

  const handleClose = () => {
    setOpen(false);
    setSelectedVersion(null);
  };

  const handleVersionSelect = (version: NoteVersion) => {
    setSelectedVersion(version);
  };

  const handleRestore = async () => {
    if (!versionDetail || !onRestore) return;
    try {
      await rollbackToVersion({
        noteId,
        versionNumber: versionDetail.versionNumber,
      }).unwrap();
      onRestore(versionDetail);
      handleClose();
    } catch (err) {
      console.error("版本回滚失败:", err);
    }
  };

  const handlePrevPage = () => {
    if (page > 0) {
      setPage(page - 1);
    }
  };

  const handleNextPage = () => {
    if (versionHistory && !versionHistory.last) {
      setPage(page + 1);
    }
  };

  const formatTime = (dateStr: string) => {
    const date = DateTime.fromISO(dateStr);
    const now = DateTime.now();
    const diff = now.diff(date, ["hours", "minutes"]);

    if (diff.hours < 1) {
      return `${Math.floor(diff.minutes)}分钟前`;
    } else if (diff.hours < 24) {
      return `${Math.floor(diff.hours)}小时前`;
    } else {
      return date.toFormat("MM-dd HH:mm");
    }
  };

  const renderVersionList = () => {
    if (isLoading) {
      return (
        <Box display="flex" justifyContent="center" p={3}>
          <CircularProgress size={24} />
        </Box>
      );
    }

    if (!versionHistory || versionHistory.content.length === 0) {
      return (
        <Box p={3} textAlign="center">
          <Typography color="textSecondary">暂无版本历史</Typography>
        </Box>
      );
    }

    return (
      <>
        <List sx={{ width: "100%", bgcolor: "background.paper", p: 0 }}>
          {versionHistory.content.map((version) => (
            <React.Fragment key={version.id}>
              <ListItem
                disablePadding
                secondaryAction={
                  <Chip
                    label={`v${version.versionNumber}`}
                    size="small"
                    color={
                      selectedVersion?.id === version.id ? "primary" : "default"
                    }
                  />
                }
              >
                <ListItemButton
                  selected={selectedVersion?.id === version.id}
                  onClick={() => handleVersionSelect(version)}
                >
                  <ListItemText
                    primary={
                      <Typography variant="subtitle2" noWrap>
                        {version.title || "无标题"}
                      </Typography>
                    }
                    secondary={
                      <Box component="span" display="flex" alignItems="center" gap={1}>
                        <Typography variant="caption" color="textSecondary">
                          {formatTime(version.createdAt)}
                        </Typography>
                        {version.changeDescription && (
                          <Typography variant="caption" color="textSecondary">
                            · {version.changeDescription}
                          </Typography>
                        )}
                      </Box>
                    }
                  />
                </ListItemButton>
              </ListItem>
              <Divider />
            </React.Fragment>
          ))}
        </List>
        <Box display="flex" justifyContent="space-between" alignItems="center" px={2} py={1}>
          <Typography variant="caption" color="textSecondary">
            共 {versionHistory.totalElements} 个版本
          </Typography>
          <Box>
            <IconButton size="small" onClick={handlePrevPage} disabled={page === 0}>
              <NavigateBeforeIcon />
            </IconButton>
            <IconButton
              size="small"
              onClick={handleNextPage}
              disabled={versionHistory.last}
            >
              <NavigateNextIcon />
            </IconButton>
          </Box>
        </Box>
      </>
    );
  };

  const renderVersionDetail = () => {
    if (!selectedVersion) {
      return (
        <Box
          display="flex"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          height="100%"
          color="textSecondary"
        >
          <CompareArrowsIcon sx={{ fontSize: 48, mb: 1, opacity: 0.3 }} />
          <Typography>选择一个版本查看内容</Typography>
        </Box>
      );
    }

    if (isLoadingDetail) {
      return (
        <Box display="flex" justifyContent="center" p={3}>
          <CircularProgress size={24} />
        </Box>
      );
    }

    if (!versionDetail) {
      return (
        <Box p={3} textAlign="center">
          <Typography color="error">加载版本详情失败</Typography>
        </Box>
      );
    }

    return (
      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <Box sx={{ p: 2, borderBottom: "1px solid", borderColor: "divider" }}>
          <Typography variant="h6" gutterBottom>
            {versionDetail.title || "无标题"}
          </Typography>
          <Box display="flex" gap={1}>
            <Chip
              label={`版本 ${versionDetail.versionNumber}`}
              size="small"
              color="primary"
            />
            <Chip
              label={formatTime(versionDetail.createdAt)}
              size="small"
              variant="outlined"
            />
          </Box>
        </Box>
        <Box sx={{ p: 2, flex: 1, overflow: "auto" }}>
          <Typography
            variant="body2"
            sx={{
              whiteSpace: "pre-wrap",
              fontFamily: "monospace",
              lineHeight: 1.6,
            }}
          >
            {versionDetail.content || "无内容"}
          </Typography>
        </Box>
      </Box>
    );
  };

  return (
    <>
      <Tooltip title="版本历史">
        <IconButton onClick={handleOpen} size="small">
          <HistoryIcon />
        </IconButton>
      </Tooltip>

      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: { height: "80vh" },
        }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            pb: 1,
          }}
        >
          <Box display="flex" alignItems="center" gap={1}>
            <HistoryIcon />
            <Typography variant="h6">版本历史</Typography>
          </Box>
          <IconButton onClick={handleClose} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ p: 0 }}>
          <Box display="flex" height="100%">
            {/* 左侧：版本列表 */}
            <Paper
              elevation={0}
              sx={{
                width: 320,
                borderRight: "1px solid",
                borderColor: "divider",
                overflow: "auto",
              }}
            >
              {renderVersionList()}
            </Paper>

            {/* 右侧：版本详情 */}
            <Box sx={{ flex: 1, overflow: "hidden" }}>
              {renderVersionDetail()}
            </Box>
          </Box>
        </DialogContent>

        <DialogActions>
          <Button onClick={handleClose}>关闭</Button>
          {selectedVersion && onRestore && (
            <Button
              onClick={handleRestore}
              variant="contained"
              startIcon={<RestoreIcon />}
              disabled={!versionDetail || isLoadingDetail || isRollingBack}
            >
              {isRollingBack ? "回滚中..." : isLoadingDetail ? "加载中..." : "恢复此版本"}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
};

export default VersionHistory;
