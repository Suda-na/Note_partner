import { IconButton, Tooltip, Box, keyframes } from '@mui/material';
import { LightMode, DarkMode } from '@mui/icons-material';

// 旋转动画
const rotate = keyframes`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`;

// 脉冲动画
const pulse = keyframes`
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(14, 165, 233, 0.4);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(14, 165, 233, 0);
  }
`;

interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
}

export default function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  return (
    <Tooltip
      title={isDark ? '切换到白天模式' : '切换到黑夜模式'}
      placement="left"
      arrow
    >
      <IconButton
        onClick={onToggle}
        aria-label={isDark ? '切换到白天模式' : '切换到黑夜模式'}
        sx={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          width: 56,
          height: 56,
          zIndex: 1000,
          background: isDark
            ? 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)'
            : 'linear-gradient(135deg, #ffffff 0%, #f1f5f9 100%)',
          border: isDark
            ? '1px solid rgba(56, 189, 248, 0.3)'
            : '1px solid rgba(14, 165, 233, 0.3)',
          boxShadow: isDark
            ? '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(56, 189, 248, 0.1)'
            : '0 8px 32px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(14, 165, 233, 0.1)',
          transition: 'all 0.3s ease',
          animation: `${pulse} 3s ease-in-out infinite`,
          '&:hover': {
            transform: 'scale(1.1) rotate(15deg)',
            boxShadow: isDark
              ? '0 12px 40px rgba(0, 0, 0, 0.6), 0 0 0 2px rgba(56, 189, 248, 0.2)'
              : '0 12px 40px rgba(0, 0, 0, 0.2), 0 0 0 2px rgba(14, 165, 233, 0.2)',
          },
          '&:active': {
            transform: 'scale(0.95)',
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            animation: isDark ? 'none' : `${rotate} 20s linear infinite`,
          }}
        >
          {isDark ? (
            <DarkMode
              sx={{
                fontSize: 28,
                color: '#fbbf24',
                filter: 'drop-shadow(0 0 8px rgba(251, 191, 36, 0.5))',
              }}
            />
          ) : (
            <LightMode
              sx={{
                fontSize: 28,
                color: '#f59e0b',
                filter: 'drop-shadow(0 0 8px rgba(245, 158, 11, 0.5))',
              }}
            />
          )}
        </Box>
      </IconButton>
    </Tooltip>
  );
}