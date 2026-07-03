import type { Theme } from '@mui/material';

export const authKeyframes = `
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  @keyframes fadeInUp {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes fadeInLeft {
    from { opacity: 0; transform: translateX(-10px); }
    to { opacity: 0.6; transform: translateX(0); }
  }
  @keyframes pulse {
    0%, 100% { transform: scale(1); opacity: 0.5; }
    50% { transform: scale(1.05); opacity: 0.8; }
  }
`;

// 深色主题输入框样式
const darkTextFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 2,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    transition: 'all 0.2s ease',
    '& fieldset': {
      borderColor: 'rgba(56, 189, 248, 0.1)',
    },
    '&:hover fieldset': {
      borderColor: 'rgba(56, 189, 248, 0.3)',
    },
    '&.Mui-focused': {
      backgroundColor: 'rgba(15, 23, 42, 0.7)',
      boxShadow: '0 0 0 2px rgba(14, 165, 233, 0.2)',
    },
    '&.Mui-focused fieldset': {
      borderColor: '#0ea5e9',
      borderWidth: 1,
    },
  },
  '& .MuiInputLabel-root': {
    color: 'rgba(148, 163, 184, 0.6)',
    fontSize: '0.9rem',
  },
  '& .MuiInputLabel-root.Mui-focused': {
    color: '#0ea5e9',
  },
  '& .MuiInputBase-input': {
    color: '#f1f5f9',
    fontSize: '0.95rem',
  },
  '& .MuiInputAdornment-root': {
    color: 'rgba(148, 163, 184, 0.4)',
  },
};

// 浅色主题输入框样式
const lightTextFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 2,
    backgroundColor: 'rgba(241, 245, 249, 0.8)',
    transition: 'all 0.2s ease',
    '& fieldset': {
      borderColor: 'rgba(14, 165, 233, 0.15)',
    },
    '&:hover fieldset': {
      borderColor: 'rgba(14, 165, 233, 0.4)',
    },
    '&.Mui-focused': {
      backgroundColor: 'rgba(241, 245, 249, 1)',
      boxShadow: '0 0 0 2px rgba(14, 165, 233, 0.15)',
    },
    '&.Mui-focused fieldset': {
      borderColor: '#0ea5e9',
      borderWidth: 1,
    },
  },
  '& .MuiInputLabel-root': {
    color: 'rgba(71, 85, 105, 0.7)',
    fontSize: '0.9rem',
  },
  '& .MuiInputLabel-root.Mui-focused': {
    color: '#0ea5e9',
  },
  '& .MuiInputBase-input': {
    color: '#0f172a',
    fontSize: '0.95rem',
  },
  '& .MuiInputAdornment-root': {
    color: 'rgba(71, 85, 105, 0.5)',
  },
};

export const textFieldSx = (_theme: Theme, isDark: boolean = true) => {
  return isDark ? darkTextFieldSx : lightTextFieldSx;
};

export const submitButtonSx = (loading: boolean, _theme: Theme, isDark: boolean = true) => ({
  mt: 3,
  mb: 2,
  py: 1.5,
  borderRadius: 2,
  fontWeight: 600,
  fontSize: '0.95rem',
  letterSpacing: '0.02em',
  textTransform: 'none' as const,
  background: loading
    ? 'rgba(14, 165, 233, 0.5)'
    : 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
  boxShadow: loading
    ? 'none'
    : isDark
      ? '0 4px 20px rgba(14, 165, 233, 0.25), 0 2px 8px rgba(14, 165, 233, 0.15)'
      : '0 4px 20px rgba(14, 165, 233, 0.2), 0 2px 8px rgba(14, 165, 233, 0.1)',
  transition: 'all 0.2s ease',
  position: 'relative' as const,
  overflow: 'hidden' as const,
  '&:hover': {
    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
    boxShadow: isDark
      ? '0 6px 28px rgba(14, 165, 233, 0.35), 0 3px 12px rgba(14, 165, 233, 0.2)'
      : '0 6px 28px rgba(14, 165, 233, 0.3), 0 3px 12px rgba(14, 165, 233, 0.15)',
    transform: 'translateY(-1px)',
  },
  '&:active': {
    transform: 'translateY(0px)',
  },
  '&.Mui-disabled': {
    color: 'rgba(255, 255, 255, 0.5)',
    background: 'rgba(14, 165, 233, 0.3)',
  },
});

export const loadingSpinnerSx = {
  width: 18,
  height: 18,
  border: '2px solid rgba(255, 255, 255, 0.2)',
  borderTopColor: '#fff',
  borderRadius: '50%',
  animation: 'spin 0.8s linear infinite',
};

// 浅色主题的loading spinner
export const loadingSpinnerLightSx = {
  width: 18,
  height: 18,
  border: '2px solid rgba(255, 255, 255, 0.3)',
  borderTopColor: '#fff',
  borderRadius: '50%',
  animation: 'spin 0.8s linear infinite',
};
