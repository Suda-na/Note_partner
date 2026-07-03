import React from 'react';
import { Card, CardContent, Typography, Box, keyframes } from '@mui/material';

const fadeInUp = keyframes`
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

interface StatsCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  subtitle?: string;
  gradient?: string;
  changeRate?: number;
}

export default function StatsCard({ title, value, icon, color, subtitle, gradient, changeRate }: StatsCardProps) {
  const defaultGradient = `linear-gradient(135deg, ${color} 0%, ${color}99 100%)`;

  return (
    <Card
      sx={{
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 3,
        boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
        animation: `${fadeInUp} 0.5s ease-out both`,
        transition: 'transform 0.25s ease, box-shadow 0.25s ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: `0 8px 30px ${color}22`,
        },
      }}
    >
      {/* Gradient background overlay */}
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: '55%',
          height: '100%',
          background: gradient || defaultGradient,
          opacity: 0.1,
          borderRadius: '0 12px 12px 0',
        }}
      />

      <CardContent sx={{ position: 'relative', zIndex: 1, p: 3, '&:last-child': { pb: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box>
            <Typography
              color="text.secondary"
              gutterBottom
              variant="body2"
              sx={{ fontWeight: 500, letterSpacing: 0.5, textTransform: 'uppercase', fontSize: 11 }}
            >
              {title}
            </Typography>
            <Typography
              variant="h3"
              sx={{
                fontWeight: 800,
                lineHeight: 1.2,
                color: 'text.primary',
              }}
            >
              {value}
            </Typography>
            {changeRate != null && (
              <Typography
                variant="body2"
                sx={{
                  mt: 0.5,
                  fontWeight: 600,
                  color: changeRate >= 0 ? 'success.main' : 'error.main',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                }}
              >
                {changeRate >= 0 ? '▲' : '▼'} {Math.abs(changeRate).toFixed(1)}%
              </Typography>
            )}
            {subtitle && (
              <Typography
                variant="body2"
                sx={{
                  mt: 0.75,
                  color: 'text.secondary',
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
          <Box
            sx={{
              color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 56,
              height: 56,
              borderRadius: '14px',
              background: gradient || defaultGradient,
              opacity: 1,
              '& .MuiSvgIcon-root': {
                fontSize: 32,
                color: '#fff',
              },
            }}
          >
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
