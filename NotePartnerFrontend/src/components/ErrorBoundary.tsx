import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import RefreshIcon from "@mui/icons-material/Refresh";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import BugReportIcon from "@mui/icons-material/BugReport";
import React, { Component, ErrorInfo, ReactNode } from "react";
import zhCN from "i18n/zh-CN";
import { errorLogger } from "../utility/errorLogger";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  copied: boolean;
  errorId: string | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      copied: false,
      errorId: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    
    // 记录错误到日志系统
    const errorId = errorLogger.logComponentError(error, errorInfo.componentStack ?? undefined);
    this.setState({ errorId });
    
    // 调用外部错误处理回调
    this.props.onError?.(error, errorInfo);
    
    // 开发环境下输出详细错误信息
    if (process.env.NODE_ENV === 'development') {
      console.error("ErrorBoundary caught an error:", error, errorInfo);
    }
  }

  handleRefresh = () => {
    window.location.reload();
  };

  handleCopyError = () => {
    const { error, errorInfo, errorId } = this.state;
    const errorText = [
      `错误ID: ${errorId}`,
      `时间: ${new Date().toISOString()}`,
      `URL: ${window.location.href}`,
      `错误: ${error?.toString()}`,
      `组件栈: ${errorInfo?.componentStack}`,
      `错误堆栈: ${error?.stack}`,
    ].join("\n");

    navigator.clipboard.writeText(errorText).then(() => {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2000);
    });
  };

  handleReportError = () => {
    const { error, errorInfo, errorId } = this.state;
    // 这里可以集成错误上报服务，如 Sentry
    // 目前只是复制错误信息
    this.handleCopyError();
    
    // 可以在这里添加错误上报逻辑
    if (process.env.NODE_ENV === 'development') {
      console.log("Error reported:", {
        errorId,
        error: error?.toString(),
        componentStack: errorInfo?.componentStack,
      });
    }
  };

  render() {
    if (this.state.hasError) {
      // 如果提供了自定义fallback，使用它
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100vh",
            padding: "40px 20px",
            backgroundColor: "#fafafa",
            fontFamily: "'Roboto', 'Helvetica', 'Arial', sans-serif",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              maxWidth: "500px",
              textAlign: "center",
            }}
          >
            <ErrorOutlineIcon
              style={{ fontSize: "80px", color: "#e0e0e0", marginBottom: "24px" }}
            />
            <h2
              style={{
                fontSize: "24px",
                color: "#333",
                marginBottom: "8px",
                fontWeight: 500,
              }}
            >
              {zhCN.errorBoundary.title}
            </h2>
            <p
              style={{
                fontSize: "14px",
                color: "#888",
                marginBottom: "16px",
                lineHeight: 1.6,
              }}
            >
              {zhCN.errorBoundary.description}
            </p>
            
            {this.state.errorId && (
              <p
                style={{
                  fontSize: "12px",
                  color: "#aaa",
                  marginBottom: "24px",
                  fontFamily: "monospace",
                }}
              >
                错误ID: {this.state.errorId}
              </p>
            )}

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }}>
              <button
                onClick={this.handleRefresh}
                style={{
                  padding: "10px 24px",
                  fontSize: "14px",
                  backgroundColor: "#1a73e8",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  transition: "background-color 0.2s",
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.backgroundColor = "#1557b0";
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.backgroundColor = "#1a73e8";
                }}
              >
                <RefreshIcon style={{ fontSize: "18px" }} />
                {zhCN.errorBoundary.refresh}
              </button>
              
              <button
                onClick={this.handleCopyError}
                style={{
                  padding: "10px 24px",
                  fontSize: "14px",
                  backgroundColor: "transparent",
                  color: "#666",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  transition: "all 0.2s",
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.borderColor = "#999";
                  e.currentTarget.style.color = "#333";
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.borderColor = "#ddd";
                  e.currentTarget.style.color = "#666";
                }}
              >
                {this.state.copied ? (
                  <>
                    <CheckIcon style={{ fontSize: "18px" }} />
                    {zhCN.errorBoundary.copied}
                  </>
                ) : (
                  <>
                    <ContentCopyIcon style={{ fontSize: "18px" }} />
                    {zhCN.errorBoundary.copyError}
                  </>
                )}
              </button>
              
              <button
                onClick={this.handleReportError}
                style={{
                  padding: "10px 24px",
                  fontSize: "14px",
                  backgroundColor: "transparent",
                  color: "#666",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  transition: "all 0.2s",
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.borderColor = "#999";
                  e.currentTarget.style.color = "#333";
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.borderColor = "#ddd";
                  e.currentTarget.style.color = "#666";
                }}
              >
                <BugReportIcon style={{ fontSize: "18px" }} />
                报告问题
              </button>
            </div>

            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details
                style={{
                  marginTop: "32px",
                  padding: "16px",
                  backgroundColor: "#f5f5f5",
                  borderRadius: "8px",
                  width: "100%",
                  textAlign: "left",
                  fontSize: "12px",
                  fontFamily: "monospace",
                  color: "#666",
                  maxHeight: "200px",
                  overflow: "auto",
                }}
              >
                <summary style={{ cursor: "pointer", marginBottom: "8px", color: "#333" }}>
                  开发者信息
                </summary>
                <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
                  {this.state.error.toString()}
                  {"\n\n"}
                  {this.state.error.stack}
                  {"\n\n组件栈:\n"}
                  {this.state.errorInfo?.componentStack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
