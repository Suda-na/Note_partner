import React from "react";
import "./EmptyState.scss";

interface EmptyStateProps {
  /** 图标组件，如 <DeleteOutlinedIcon /> */
  icon: React.ReactNode;
  /** 主标题 */
  title: string;
  /** 副标题/描述（可选） */
  description?: string;
  /** 操作按钮文案（可选） */
  actionLabel?: string;
  /** 操作按钮点击回调 */
  onAction?: () => void;
  /** 尺寸：full 占半屏居中，compact 紧凑型 */
  size?: "full" | "compact";
  /** 额外 className */
  className?: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  size = "full",
  className = "",
}) => {
  return (
    <div className={`empty-state empty-state--${size} ${className}`}>
      <div className="empty-state__icon">
        {icon}
      </div>
      <h3 className="empty-state__title">{title}</h3>
      {description && <p className="empty-state__desc">{description}</p>}
      {actionLabel && onAction && (
        <button className="empty-state__action" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
