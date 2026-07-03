import React from 'react';
import './Skeleton.scss';

interface SkeletonProps {
  variant?: 'text' | 'title' | 'avatar' | 'thumbnail' | 'card';
  width?: string | number;
  height?: string | number;
  count?: number;
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  variant = 'text',
  width,
  height,
  count = 1,
  className = '',
}) => {
  const style: React.CSSProperties = {};
  if (width) style.width = typeof width === 'number' ? `${width}px` : width;
  if (height) style.height = typeof height === 'number' ? `${height}px` : height;

  const renderSkeleton = () => {
    switch (variant) {
      case 'title':
        return <div className={`skeleton skeleton-title ${className}`} style={style} />;
      case 'avatar':
        return <div className={`skeleton skeleton-avatar ${className}`} style={style} />;
      case 'thumbnail':
        return <div className={`skeleton skeleton-thumbnail ${className}`} style={style} />;
      case 'card':
        return (
          <div className={`skeleton-card ${className}`}>
            <div className="skeleton skeleton-card-image" />
            <div className="skeleton-card-content">
              <div className="skeleton skeleton-title" />
              <div className="skeleton skeleton-text" />
              <div className="skeleton skeleton-text short" />
            </div>
          </div>
        );
      default:
        return <div className={`skeleton skeleton-text ${className}`} style={style} />;
    }
  };

  if (count === 1) {
    return renderSkeleton();
  }

  return (
    <div className="skeleton-group">
      {Array.from({ length: count }).map((_, index) => (
        <React.Fragment key={index}>
          {renderSkeleton()}
        </React.Fragment>
      ))}
    </div>
  );
};

// 预定义的骨架屏组件
export const NoteCardSkeleton: React.FC = () => (
  <div className="note-card-skeleton">
    <div className="skeleton skeleton-title" />
    <div className="skeleton skeleton-text" />
    <div className="skeleton skeleton-text" />
    <div className="skeleton skeleton-text short" />
    <div className="skeleton-chips">
      <div className="skeleton skeleton-chip" />
      <div className="skeleton skeleton-chip" />
    </div>
  </div>
);

export const NoteListSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <div className="note-list-skeleton">
    {Array.from({ length: count }).map((_, index) => (
      <NoteCardSkeleton key={index} />
    ))}
  </div>
);

export const SidebarSkeleton: React.FC = () => (
  <div className="sidebar-skeleton">
    <div className="skeleton sidebar-item" />
    <div className="skeleton sidebar-item" />
    <div className="skeleton sidebar-item" />
    <div className="skeleton sidebar-item active" />
    <div className="skeleton sidebar-item" />
    <div className="skeleton sidebar-item" />
  </div>
);

export const ProfileSkeleton: React.FC = () => (
  <div className="profile-skeleton">
    <div className="skeleton skeleton-avatar large" />
    <div className="skeleton skeleton-title" />
    <div className="skeleton skeleton-text" />
  </div>
);