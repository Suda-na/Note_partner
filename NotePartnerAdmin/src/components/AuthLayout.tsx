import type { ReactNode } from 'react';
import { Card, CardContent, Typography, Box, useMediaQuery, useTheme } from '@mui/material';
import { AdminPanelSettings } from '@mui/icons-material';
import { authKeyframes } from '../utils/authStyles';

interface AuthLayoutProps {
  children: ReactNode;
  subtitle: string;
  footer: ReactNode;
  isDark?: boolean;
}

export default function AuthLayout({ children, subtitle, footer, isDark = true }: AuthLayoutProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  // 主题颜色配置
  const colors = {
    dark: {
      leftBg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
      rightBg: '#0f172a',
      mobileBg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      cardBg: 'rgba(30, 41, 59, 0.8)',
      cardShadow: '0 25px 50px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(56, 189, 248, 0.1)',
      cardBorder: '1px solid rgba(56, 189, 248, 0.05)',
      titleColor: '#f1f5f9',
      subtitleColor: 'rgba(148, 163, 184, 0.6)',
      patternOpacity: 0.03,
      circleBorder: 'rgba(56, 189, 248, 0.1)',
      accentLine: 'rgba(56, 189, 248, 0.3)',
      featureDot: '#0ea5e9',
      featureText: 'rgba(203, 213, 225, 0.7)',
      bottomText: 'rgba(100, 116, 139, 0.4)',
      gridPattern: 'rgba(56, 189, 248, 0.5)',
      accentGradient: 'linear-gradient(90deg, transparent, #0ea5e9, transparent)',
    },
    light: {
      leftBg: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 50%, #f8fafc 100%)',
      rightBg: '#f1f5f9',
      mobileBg: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
      cardBg: 'rgba(255, 255, 255, 0.95)',
      cardShadow: '0 25px 50px rgba(0, 0, 0, 0.1), 0 0 0 1px rgba(14, 165, 233, 0.1)',
      cardBorder: '1px solid rgba(14, 165, 233, 0.1)',
      titleColor: '#0f172a',
      subtitleColor: 'rgba(71, 85, 105, 0.8)',
      patternOpacity: 0.05,
      circleBorder: 'rgba(14, 165, 233, 0.15)',
      accentLine: 'rgba(14, 165, 233, 0.4)',
      featureDot: '#0ea5e9',
      featureText: 'rgba(51, 65, 85, 0.8)',
      bottomText: 'rgba(100, 116, 139, 0.5)',
      gridPattern: 'rgba(14, 165, 233, 0.3)',
      accentGradient: 'linear-gradient(90deg, transparent, #0ea5e9, transparent)',
    },
  };

  const currentColors = isDark ? colors.dark : colors.light;

  return (
    <>
      <style>{authKeyframes}</style>
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
          transition: 'background-color 0.3s ease',
        }}
      >
        {/* Left decorative panel - hidden on mobile */}
        {!isMobile && (
          <Box
            sx={{
              flex: '0 0 45%',
              position: 'relative',
              background: currentColors.leftBg,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              p: 6,
              overflow: 'hidden',
              transition: 'background 0.3s ease',
            }}
          >
            {/* Geometric pattern */}
            <Box sx={{
              position: 'absolute',
              inset: 0,
              opacity: currentColors.patternOpacity,
              backgroundImage: (`
                linear-gradient(30deg, ${isDark ? '#38bdf8' : '#0ea5e9'} 12%, transparent 12.5%, transparent 87%, ${isDark ? '#38bdf8' : '#0ea5e9'} 87.5%, ${isDark ? '#38bdf8' : '#0ea5e9'}),
                linear-gradient(150deg, ${isDark ? '#38bdf8' : '#0ea5e9'} 12%, transparent 12.5%, transparent 87%, ${isDark ? '#38bdf8' : '#0ea5e9'} 87.5%, ${isDark ? '#38bdf8' : '#0ea5e9'}),
                linear-gradient(30deg, ${isDark ? '#38bdf8' : '#0ea5e9'} 12%, transparent 12.5%, transparent 87%, ${isDark ? '#38bdf8' : '#0ea5e9'} 87.5%, ${isDark ? '#38bdf8' : '#0ea5e9'}),
                linear-gradient(150deg, ${isDark ? '#38bdf8' : '#0ea5e9'} 12%, transparent 12.5%, transparent 87%, ${isDark ? '#38bdf8' : '#0ea5e9'} 87.5%, ${isDark ? '#38bdf8' : '#0ea5e9'}),
                linear-gradient(60deg, ${isDark ? '#0ea5e9' : '#0284c7'} 25%, transparent 25.5%, transparent 75%, ${isDark ? '#0ea5e9' : '#0284c7'} 75%, ${isDark ? '#0ea5e9' : '#0284c7'}),
                linear-gradient(60deg, ${isDark ? '#0ea5e9' : '#0284c7'} 25%, transparent 25.5%, transparent 75%, ${isDark ? '#0ea5e9' : '#0284c7'} 75%, ${isDark ? '#0ea5e9' : '#0284c7'})
              ` as string),
              backgroundSize: '80px 140px',
              backgroundPosition: '0 0, 0 0, 40px 70px, 40px 70px, 0 0, 40px 70px',
              transition: 'opacity 0.3s ease',
            }} />

            {/* Decorative circles */}
            <Box sx={{
              position: 'absolute',
              top: '10%',
              left: '15%',
              width: 300,
              height: 300,
              borderRadius: '50%',
              border: `1px solid ${currentColors.circleBorder}`,
              animation: 'pulse 8s ease-in-out infinite',
              transition: 'border-color 0.3s ease',
            }} />
            <Box sx={{
              position: 'absolute',
              bottom: '20%',
              right: '10%',
              width: 200,
              height: 200,
              borderRadius: '50%',
              border: `1px solid ${currentColors.circleBorder}`,
              animation: 'pulse 6s ease-in-out infinite 2s',
              transition: 'border-color 0.3s ease',
            }} />

            {/* Accent line */}
            <Box sx={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: 1,
              height: '100%',
              background: `linear-gradient(180deg, transparent 0%, ${currentColors.accentLine} 50%, transparent 100%)`,
              transition: 'background 0.3s ease',
            }} />

            {/* Content */}
            <Box sx={{
              position: 'relative',
              zIndex: 1,
              textAlign: 'center',
              maxWidth: 400,
            }}>
              <Box sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 80,
                height: 80,
                borderRadius: '20px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #38bdf8 100%)',
                boxShadow: isDark
                  ? '0 20px 60px rgba(14, 165, 233, 0.3)'
                  : '0 20px 60px rgba(14, 165, 233, 0.2)',
                mb: 4,
              }}>
                <AdminPanelSettings sx={{ fontSize: 42, color: '#fff' }} />
              </Box>

              <Typography
                variant="h3"
                sx={{
                  fontWeight: 800,
                  color: currentColors.titleColor,
                  letterSpacing: '-0.03em',
                  mb: 2,
                  lineHeight: 1.1,
                  transition: 'color 0.3s ease',
                }}
              >
                NotePartner
              </Typography>

              <Typography
                variant="h6"
                sx={{
                  color: isDark ? 'rgba(148, 163, 184, 0.8)' : 'rgba(71, 85, 105, 0.8)',
                  fontWeight: 400,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  fontSize: '0.75rem',
                  mb: 4,
                  transition: 'color 0.3s ease',
                }}
              >
                管理后台控制台
              </Typography>

              <Box sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                alignItems: 'center',
              }}>
                {['系统监控', '数据分析', '用户管理'].map((item, index) => (
                  <Box
                    key={item}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      opacity: 0.6,
                      animation: `fadeInLeft 0.5s ease-out ${0.2 + index * 0.1}s both`,
                    }}
                  >
                    <Box sx={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: currentColors.featureDot,
                      transition: 'background 0.3s ease',
                    }} />
                    <Typography
                      variant="body2"
                      sx={{
                        color: currentColors.featureText,
                        fontSize: '0.85rem',
                        letterSpacing: '0.02em',
                        transition: 'color 0.3s ease',
                      }}
                    >
                      {item}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>

            {/* Bottom text */}
            <Typography
              variant="caption"
              sx={{
                position: 'absolute',
                bottom: 30,
                color: currentColors.bottomText,
                fontSize: '0.7rem',
                letterSpacing: '0.15em',
                textTransform: 'uppercase',
                transition: 'color 0.3s ease',
              }}
            >
              Secure Admin Portal
            </Typography>
          </Box>
        )}

        {/* Right side - Login form */}
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: isMobile
              ? currentColors.mobileBg
              : currentColors.rightBg,
            p: { xs: 2, sm: 4 },
            position: 'relative',
            transition: 'background 0.3s ease',
          }}
        >
          {/* Subtle grid for mobile */}
          {isMobile && (
            <Box sx={{
              position: 'absolute',
              inset: 0,
              opacity: isDark ? 0.02 : 0.04,
              backgroundImage: `radial-gradient(${currentColors.gridPattern} 1px, transparent 1px)`,
              backgroundSize: '24px 24px',
              pointerEvents: 'none',
              transition: 'opacity 0.3s ease',
            }} />
          )}

          <Card
            sx={{
              maxWidth: 420,
              width: '100%',
              borderRadius: 3,
              background: currentColors.cardBg,
              backdropFilter: 'blur(20px)',
              boxShadow: currentColors.cardShadow,
              border: currentColors.cardBorder,
              animation: 'fadeInUp 0.6s ease-out',
              overflow: 'visible',
              position: 'relative',
              transition: 'background 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease',
            }}
          >
            {/* Top accent line */}
            <Box sx={{
              height: 2,
              borderRadius: '12px 12px 0 0',
              background: currentColors.accentGradient,
              transition: 'background 0.3s ease',
            }} />

            <CardContent sx={{ p: { xs: 3, sm: 4.5 } }}>
              {/* Mobile header */}
              {isMobile && (
                <Box sx={{ textAlign: 'center', mb: 3 }}>
                  <Box sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 56,
                    height: 56,
                    borderRadius: '16px',
                    background: 'linear-gradient(135deg, #0ea5e9 0%, #38bdf8 100%)',
                    boxShadow: isDark
                      ? '0 12px 40px rgba(14, 165, 233, 0.3)'
                      : '0 12px 40px rgba(14, 165, 233, 0.2)',
                    mb: 2,
                  }}>
                    <AdminPanelSettings sx={{ fontSize: 28, color: '#fff' }} />
                  </Box>
                  <Typography
                    variant="h5"
                    sx={{
                      fontWeight: 700,
                      color: currentColors.titleColor,
                      letterSpacing: '-0.02em',
                      transition: 'color 0.3s ease',
                    }}
                  >
                    NotePartner
                  </Typography>
                </Box>
              )}

              {/* Desktop header */}
              {!isMobile && (
                <Box sx={{ mb: 4 }}>
                  <Typography
                    variant="h5"
                    sx={{
                      fontWeight: 700,
                      color: currentColors.titleColor,
                      letterSpacing: '-0.02em',
                      mb: 0.5,
                      transition: 'color 0.3s ease',
                    }}
                  >
                    欢迎回来
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: currentColors.subtitleColor,
                      fontSize: '0.85rem',
                      transition: 'color 0.3s ease',
                    }}
                  >
                    {subtitle}
                  </Typography>
                </Box>
              )}

              {children}

              {footer}
            </CardContent>
          </Card>
        </Box>
      </Box>
    </>
  );
}
