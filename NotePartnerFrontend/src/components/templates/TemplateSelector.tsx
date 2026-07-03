import React, { useState, useMemo, RefObject } from "react";
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  InputAdornment,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import DescriptionIcon from "@mui/icons-material/Description";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import { NoteTemplate, useGetAllTemplatesQuery, useUseTemplateMutation } from "api/templateApi";

interface TemplateSelectorProps {
  open: boolean;
  onClose: () => void;
  onSelect: (template: NoteTemplate) => void;
  contentRef?: RefObject<HTMLDivElement>;
}

const TemplateSelector: React.FC<TemplateSelectorProps> = ({ open, onClose, onSelect, contentRef }) => {
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("全部");

  const { data: templates = [], isLoading } = useGetAllTemplatesQuery(undefined, {
    skip: !open,
  });

  const [recordUsage] = useUseTemplateMutation();

  // 获取所有分类
  const categories = useMemo(() => {
    const cats = new Set<string>();
    cats.add("全部");
    templates.forEach((t) => {
      if (t.category) cats.add(t.category);
    });
    return Array.from(cats);
  }, [templates]);

  // 过滤模板
  const filteredTemplates = useMemo(() => {
    let result = templates;

    // 按分类过滤
    if (selectedCategory !== "全部") {
      result = result.filter((t) => t.category === selectedCategory);
    }

    // 按关键词搜索
    if (searchKeyword.trim()) {
      const keyword = searchKeyword.toLowerCase();
      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(keyword) ||
          (t.description && t.description.toLowerCase().includes(keyword))
      );
    }

    return result;
  }, [templates, selectedCategory, searchKeyword]);

  // 按分类分组显示
  const groupedTemplates = useMemo(() => {
    const groups: Record<string, NoteTemplate[]> = {};
    filteredTemplates.forEach((t) => {
      const cat = t.category || "其他";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(t);
    });
    return groups;
  }, [filteredTemplates]);

  const handleSelectTemplate = async (template: NoteTemplate) => {
    // 记录使用次数
    try {
      await recordUsage(template.id);
    } catch (e) {
      // 使用记录失败不影响选择
    }
    onSelect(template);
    onClose();
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "工作":
        return "💼";
      case "学习":
        return "📚";
      case "生活":
        return "🏠";
      default:
        return "📁";
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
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
          <DescriptionIcon color="primary" />
          <Typography variant="h6">从模板创建</Typography>
        </Box>
        <IconButton onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ p: 0 }} ref={contentRef}>
        {/* 搜索栏 */}
        <Box sx={{ p: 2, borderBottom: "1px solid", borderColor: "divider" }}>
          <TextField
            fullWidth
            size="small"
            placeholder="搜索模板..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
        </Box>

        {/* 分类标签 */}
        <Box sx={{ px: 2, pt: 1, pb: 1 }}>
          <Tabs
            value={categories.indexOf(selectedCategory)}
            onChange={(_, idx) => setSelectedCategory(categories[idx] ?? "全部")}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ minHeight: 36 }}
          >
            {categories.map((cat) => (
              <Tab
                key={cat}
                label={cat}
                sx={{ minHeight: 36, py: 0, fontSize: "0.85rem" }}
              />
            ))}
          </Tabs>
        </Box>

        {/* 模板列表 */}
        <Box sx={{ p: 2, overflow: "auto", flex: 1 }}>
          {isLoading ? (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress />
            </Box>
          ) : filteredTemplates.length === 0 ? (
            <Box textAlign="center" p={4}>
              <DescriptionIcon sx={{ fontSize: 48, color: "text.secondary", mb: 1 }} />
              <Typography color="textSecondary">
                {searchKeyword ? "未找到匹配的模板" : "暂无模板"}
              </Typography>
            </Box>
          ) : (
            Object.entries(groupedTemplates).map(([category, categoryTemplates]) => (
              <Box key={category} sx={{ mb: 3 }}>
                <Typography
                  variant="subtitle2"
                  color="textSecondary"
                  sx={{ mb: 1, display: "flex", alignItems: "center", gap: 0.5 }}
                >
                  {getCategoryIcon(category)} {category}
                </Typography>
                <Grid container spacing={2}>
                  {categoryTemplates.map((template) => (
                    <Grid item xs={12} sm={6} md={4} key={template.id}>
                      <Card
                        elevation={1}
                        sx={{
                          height: "100%",
                          transition: "all 0.2s",
                          "&:hover": {
                            elevation: 3,
                            transform: "translateY(-2px)",
                            boxShadow: 3,
                          },
                        }}
                      >
                        <CardActionArea
                          onClick={() => handleSelectTemplate(template)}
                          sx={{ height: "100%" }}
                        >
                          <CardContent>
                            <Box display="flex" alignItems="center" gap={1} mb={1}>
                              <Typography variant="h6" component="span">
                                {template.icon || "📝"}
                              </Typography>
                              <Typography variant="subtitle1" fontWeight="bold">
                                {template.name}
                              </Typography>
                            </Box>
                            {template.description && (
                              <Typography
                                variant="body2"
                                color="textSecondary"
                                sx={{
                                  mb: 1,
                                  display: "-webkit-box",
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: "vertical",
                                  overflow: "hidden",
                                }}
                              >
                                {template.description}
                              </Typography>
                            )}
                            <Box display="flex" gap={0.5}>
                              {template.isSystem && (
                                <Chip label="系统" size="small" color="primary" variant="outlined" />
                              )}
                              {template.usageCount > 0 && (
                                <Chip
                                  label={`已用 ${template.usageCount} 次`}
                                  size="small"
                                  variant="outlined"
                                />
                              )}
                            </Box>
                          </CardContent>
                        </CardActionArea>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              </Box>
            ))
          )}
        </Box>
      </DialogContent>

      <DialogActions>
        <Typography variant="caption" color="textSecondary" sx={{ flex: 1, pl: 2 }}>
          共 {filteredTemplates.length} 个模板
        </Typography>
        <Button onClick={onClose}>取消</Button>
      </DialogActions>
    </Dialog>
  );
};

export default TemplateSelector;