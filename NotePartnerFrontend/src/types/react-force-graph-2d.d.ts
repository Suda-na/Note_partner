declare module "react-force-graph-2d" {
  import { Component } from "react";

  interface ForceGraph2DProps {
    graphData?: { nodes: any[]; links: any[] };
    width?: number;
    height?: number;
    backgroundColor?: string;
    nodeRelSize?: number;
    nodeCanvasObject?: (node: any, ctx: CanvasRenderingContext2D, globalScale?: number) => void;
    linkCanvasObject?: (link: any, ctx: CanvasRenderingContext2D, globalScale?: number) => void;
    onNodeClick?: (node: any) => void;
    onLinkClick?: (link: any) => void;
    d3VelocityDecay?: number;
    cooldownTime?: number;
    linkDirectionalParticles?: number;
    linkDirectionalParticleWidth?: number;
    ref?: any;
    [key: string]: any;
  }

  class ForceGraph2D extends Component<ForceGraph2DProps> {
    zoom(scale?: number, duration?: number): number;
    zoomToFit(duration?: number, padding?: number): void;
    centerAt(x?: number, y?: number, duration?: number): { x: number; y: number };
  }

  export default ForceGraph2D;
}