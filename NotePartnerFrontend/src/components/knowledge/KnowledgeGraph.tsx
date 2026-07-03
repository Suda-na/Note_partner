import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Box,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Tooltip,
  Typography,
} from "@mui/material";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import CenterFocusStrongIcon from "@mui/icons-material/CenterFocusStrong";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useGetKnowledgeGraphQuery, GraphNode, GraphLink } from "api/knowledgeGraphApi";

const NOTE_COLOR = "#1976d2";
const LABEL_COLOR = "#ff9800";
const SHARED_LABEL_LINK_COLOR = "rgba(25, 118, 210, 0.6)";
const LABEL_LINK_COLOR = "rgba(255, 152, 0, 0.4)";

// 动态导入 react-force-graph-2d（因为它不是默认导出）
const ForceGraph2D = React.lazy(() => import("react-force-graph-2d"));

interface KnowledgeGraphProps {
  // 可选：点击节点的回调
  onNodeClick?: (node: GraphNode) => void;
}

const KnowledgeGraph: React.FC<KnowledgeGraphProps> = ({ onNodeClick }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<any>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  const { data: graphData, isLoading, error, refetch } = useGetKnowledgeGraphQuery();

  // 更新容器尺寸
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDimensions({
          width: rect.width,
          height: rect.height,
        });
      }
    };

    // 初始更新
    updateDimensions();
    
    // 延迟更新，确保容器尺寸已计算
    const timer = setTimeout(updateDimensions, 100);
    
    window.addEventListener("resize", updateDimensions);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", updateDimensions);
    };
  }, []);

  // 截断文本至最大显示宽度
  const fitLabel = useCallback(
    (ctx: CanvasRenderingContext2D, label: string, maxWidth: number) => {
      const textWidth = ctx.measureText(label).width;
      if (textWidth <= maxWidth) return label;

      const ellipsis = "...";
      let fitted = label;
      while (fitted.length > 0 && ctx.measureText(fitted + ellipsis).width > maxWidth) {
        fitted = fitted.slice(0, -1);
      }
      return fitted + ellipsis;
    },
    []
  );

  // 渲染节点
  const renderNode = useCallback(
    (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const nodeData = node as GraphNode;
      const size = nodeData.size || 8;
      const color = nodeData.type === "note" ? NOTE_COLOR : LABEL_COLOR;

      // 绘制节点圆圈
      ctx.beginPath();
      ctx.arc(node.x!, node.y!, size, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 固定屏幕文字大小为 12px，避免随节点 size 放大
      const fontSize = 12 / globalScale;
      ctx.font = `${fontSize}px Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const label = nodeData.label || "";
      const maxLabelWidth = 100 / globalScale;
      const displayLabel = fitLabel(ctx, label, maxLabelWidth);
      const textWidth = ctx.measureText(displayLabel).width;
      const padding = 4 / globalScale;
      const bgWidth = textWidth + padding * 2;
      const bgHeight = fontSize + padding * 2;
      const bgX = node.x! - bgWidth / 2;
      const bgY = node.y! + size + 4 / globalScale;

      // 绘制文字背景（圆角矩形）
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.roundRect(bgX, bgY, bgWidth, bgHeight, 4 / globalScale);
      ctx.fill();

      // 绘制节点标签
      ctx.fillStyle = "#333";
      ctx.fillText(displayLabel, node.x!, bgY + bgHeight / 2);
    },
    [fitLabel]
  );

  // 渲染连线
  const renderLink = useCallback(
    (link: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const linkData = link as GraphLink;
      const isSharedLabels = linkData.type === "shared_labels";
      const weight = linkData.weight || 1;

      ctx.beginPath();
      ctx.moveTo(link.source.x!, link.source.y!);
      ctx.lineTo(link.target.x!, link.target.y!);
      ctx.strokeStyle = isSharedLabels ? SHARED_LABEL_LINK_COLOR : LABEL_LINK_COLOR;
      ctx.lineWidth = Math.min(3, weight);
      ctx.stroke();

      // 如果是共同标签连线，显示权重
      if (isSharedLabels && linkData.label) {
        const midX = (link.source.x! + link.target.x!) / 2;
        const midY = (link.source.y! + link.target.y!) / 2;
        ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
        ctx.font = `${10 / globalScale}px Arial, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(linkData.label, midX, midY);
      }
    },
    []
  );

  // 处理节点点击
  const handleNodeClick = useCallback(
    (node: any) => {
      const nodeData = node as GraphNode;
      if (onNodeClick) {
        onNodeClick(nodeData);
      }
    },
    [onNodeClick]
  );

  // 缩放控制
  const handleZoomIn = () => {
    if (graphRef.current) {
      const currentZoom = graphRef.current.zoom();
      graphRef.current.zoom(currentZoom * 1.2, 400);
    }
  };

  const handleZoomOut = () => {
    if (graphRef.current) {
      const currentZoom = graphRef.current.zoom();
      graphRef.current.zoom(currentZoom / 1.2, 400);
    }
  };

  const handleCenterView = () => {
    if (graphRef.current) {
      graphRef.current.zoomToFit(400);
    }
  };

  // 准备图表数据
  const chartData = graphData
    ? {
        nodes: graphData.nodes.map((node) => ({
          ...node,
          id: node.id,
        })),
        links: graphData.links.map((link) => ({
          ...link,
          source: link.source,
          target: link.target,
        })),
      }
    : { nodes: [], links: [] };

  if (isLoading) {
    return (
      <Box
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        height="100%"
        minHeight={400}
      >
        <CircularProgress size={48} />
        <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
          正在生成知识图谱...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        height="100%"
        minHeight={400}
      >
        <Typography variant="h6" color="error" gutterBottom>
          加载知识图谱失败
        </Typography>
        <Typography variant="body2" color="textSecondary">
          请稍后重试
        </Typography>
      </Box>
    );
  }

  if (!graphData || (graphData.nodes.length === 0 && graphData.links.length === 0)) {
    return (
      <Box
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        height="100%"
        minHeight={400}
      >
        <AccountTreeIcon sx={{ fontSize: 64, color: "text.secondary", mb: 2 }} />
        <Typography variant="h6" color="textSecondary" gutterBottom>
          暂无知识图谱数据
        </Typography>
        <Typography variant="body2" color="textSecondary">
          创建更多笔记和标签后，知识图谱将自动生成
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      ref={containerRef}
      sx={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 2,
        overflow: "hidden",
        backgroundColor: "#fafafa",
        boxShadow: "inset 0 0 10px rgba(0,0,0,0.05)",
      }}
    >
      {/* 工具栏 */}
      <Paper
        elevation={2}
        sx={{
          position: "absolute",
          top: 8,
          right: 8,
          zIndex: 10,
          display: "flex",
          flexDirection: "column",
          gap: 0.5,
          p: 0.5,
          backgroundColor: "rgba(255, 255, 255, 0.9)",
        }}
      >
        <Tooltip title="放大" placement="left">
          <IconButton size="small" onClick={handleZoomIn}>
            <ZoomInIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="缩小" placement="left">
          <IconButton size="small" onClick={handleZoomOut}>
            <ZoomOutIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="居中" placement="left">
          <IconButton size="small" onClick={handleCenterView}>
            <CenterFocusStrongIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="刷新" placement="left">
          <IconButton size="small" onClick={() => refetch()}>
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Paper>

      {/* 统计信息 */}
      <Paper
        elevation={2}
        sx={{
          position: "absolute",
          bottom: 8,
          left: 8,
          zIndex: 10,
          display: "flex",
          gap: 1,
          p: 1,
          backgroundColor: "rgba(255, 255, 255, 0.9)",
        }}
      >
        <Chip
          label={`笔记: ${graphData.totalNotes}`}
          size="small"
          color="primary"
          variant="outlined"
        />
        <Chip
          label={`标签: ${graphData.totalLabels}`}
          size="small"
          color="secondary"
          variant="outlined"
        />
        <Chip
          label={`连接: ${graphData.links.length}`}
          size="small"
          variant="outlined"
        />
      </Paper>

      {/* 图例 */}
      <Paper
        elevation={2}
        sx={{
          position: "absolute",
          top: 8,
          left: 8,
          zIndex: 10,
          display: "flex",
          flexDirection: "column",
          gap: 0.5,
          p: 1,
          backgroundColor: "rgba(255, 255, 255, 0.9)",
        }}
      >
        <Box display="flex" alignItems="center" gap={1}>
          <Box
            sx={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              backgroundColor: "#1976d2",
            }}
          />
          <Typography variant="caption">笔记</Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={1}>
          <Box
            sx={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              backgroundColor: "#ff9800",
            }}
          />
          <Typography variant="caption">标签</Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={1}>
          <Box
            sx={{
              width: 20,
              height: 2,
              backgroundColor: "rgba(25, 118, 210, 0.6)",
            }}
          />
          <Typography variant="caption">共同标签</Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={1}>
          <Box
            sx={{
              width: 20,
              height: 2,
              backgroundColor: "rgba(255, 152, 0, 0.4)",
            }}
          />
          <Typography variant="caption">标签关联</Typography>
        </Box>
      </Paper>

      {/* 力导向图 */}
      <React.Suspense
        fallback={
          <Box
            display="flex"
            alignItems="center"
            justifyContent="center"
            height="100%"
          >
            <CircularProgress />
          </Box>
        }
      >
        <ForceGraph2D
          ref={graphRef}
          graphData={chartData}
          width={dimensions.width}
          height={dimensions.height}
          nodeCanvasObject={renderNode}
          nodeCanvasObjectMode={() => "replace"}
          linkCanvasObject={renderLink}
          linkCanvasObjectMode={() => "replace"}
          onNodeClick={handleNodeClick}
          nodeLabel={(node: any) => {
            const nodeData = node as GraphNode;
            return `<div style="padding:4px 8px;background:rgba(0,0,0,0.8);color:#fff;border-radius:4px;font-size:12px;max-width:200px;white-space:normal;word-break:break-all;">${nodeData.label}</div>`;
          }}
          nodeRelSize={6}
          linkDirectionalParticles={2}
          linkDirectionalParticleWidth={2}
          d3VelocityDecay={0.2}
          warmupTicks={50}
          cooldownTicks={100}
          d3Force={(d3: any) => {
            d3.force("charge").strength(-400);
            d3.force("link").distance(100);
          }}
          backgroundColor="transparent"
          onEngineStop={() => {
            // 引擎冷却后自动缩放适配容器
            if (graphRef.current) {
              setTimeout(() => {
                graphRef.current.zoomToFit(400, 100);
              }, 100);
            }
          }}
        />
      </React.Suspense>
    </Box>
  );
};

export default KnowledgeGraph;