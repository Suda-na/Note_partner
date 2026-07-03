import React from "react";
import { Box, Typography } from "@mui/material";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import KnowledgeGraph from "components/knowledge/KnowledgeGraph";
import { GraphNode } from "api/knowledgeGraphApi";
import { useNavigate } from "react-router-dom";

const KnowledgeGraphPage: React.FC = () => {
  const navigate = useNavigate();

  // 处理节点点击
  const handleNodeClick = (node: GraphNode) => {
    if (node.type === "note") {
      // 如果点击的是笔记节点，导航到笔记页面
      // 从 id 中提取 noteId（格式为 "note_123"）
      const noteId = node.id.replace("note_", "");
      navigate(`/note?highlight=${noteId}`);
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: "calc(100vh - 80px)",
      }}
    >
      {/* 页面标题 */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          mb: 2,
          pb: 2,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <AccountTreeIcon sx={{ fontSize: 28, color: "primary.main" }} />
        <Typography variant="h5" fontWeight="bold">
          知识图谱
        </Typography>
        <Typography variant="body2" color="textSecondary" sx={{ ml: 2 }}>
          可视化展示笔记之间的关联关系
        </Typography>
      </Box>

      {/* 知识图谱容器 */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          borderRadius: 2,
          overflow: "hidden",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          position: "relative",
          height: "calc(100vh - 250px)",
        }}
      >
        <KnowledgeGraph onNodeClick={handleNodeClick} />
      </Box>

      {/* 使用说明 */}
      <Box
        sx={{
          mt: 2,
          p: 2,
          backgroundColor: "action.hover",
          borderRadius: 1,
        }}
      >
        <Typography variant="body2" color="textSecondary">
          <strong>使用说明：</strong>
          知识图谱基于您的笔记和标签自动生成。蓝色节点代表笔记，橙色节点代表标签。
          笔记之间的连线表示它们共享相同的标签，连线越粗表示共同标签越多。
          点击笔记节点可以跳转到对应的笔记页面。使用鼠标滚轮可以缩放，拖拽可以平移视图。
        </Typography>
      </Box>
    </Box>
  );
};

export default KnowledgeGraphPage;