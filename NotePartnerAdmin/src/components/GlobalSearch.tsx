import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  TextField,
  InputAdornment,
  Paper,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Typography,
  Chip,
  Divider,
  CircularProgress,
  alpha,
  styled,
  Fade,
  Backdrop,
} from '@mui/material';
import {
  Search as SearchIcon,
  Person as PersonIcon,
  Note as NoteIcon,
  Label as LabelIcon,
  Close as ClearIcon,
  ArrowForward as ArrowIcon,
} from '@mui/icons-material';
import { globalSearch, type SearchResult, type SearchResponse } from '../api/searchApi';
import { getAvatarUrl } from '../utils/avatarUtils';

const Overlay = styled(Backdrop)(({ theme }) => ({
  zIndex: theme.zIndex.modal + 1,
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'flex-start',
  paddingTop: '15vh',
}));

const SearchWrapper = styled(Box)({
  width: '100%',
  maxWidth: 560,
  margin: '0 auto',
});

const SearchResultsPaper = styled(Paper)(({ theme }) => ({
  marginTop: theme.spacing(1),
  maxHeight: 360,
  overflow: 'auto',
  borderRadius: theme.shape.borderRadius,
  boxShadow: theme.shadows[8],
}));

const SearchResultItem = styled(ListItem)(({ theme }) => ({
  padding: theme.spacing(1, 2),
  cursor: 'pointer',
  transition: theme.transitions.create(['background-color']),
  '&:hover': {
    backgroundColor: alpha(theme.palette.primary.main, 0.08),
  },
}));

const TypeChip = styled(Chip)({
  height: 20,
  fontSize: 11,
  fontWeight: 500,
});

const ShortcutHint = styled(Box)(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 24,
  height: 22,
  padding: '0 6px',
  borderRadius: 4,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: alpha(theme.palette.text.primary, 0.06),
  fontSize: 12,
  fontWeight: 600,
  color: theme.palette.text.secondary,
  lineHeight: 1,
}));

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

export default function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const flatResults: SearchResult[] = results
    ? [...results.users, ...results.notes, ...results.labels]
    : [];

  // 打开时聚焦输入框并重置状态
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setKeyword('');
      setResults(null);
      setError(null);
      setSelectedIndex(-1);
    }
  }, [open]);

  // 防抖搜索
  useEffect(() => {
    if (!keyword.trim()) {
      setResults(null);
      setError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await globalSearch(keyword.trim());
        setResults(res.data);
      } catch (err: any) {
        setError('搜索失败，请重试');
        if (import.meta.env.DEV) {
          console.error('Search error:', err);
        }
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [keyword]);

  // 搜索结果变化时重置选中索引
  useEffect(() => {
    setSelectedIndex(-1);
  }, [results]);

  const handleResultClick = useCallback((result: SearchResult) => {
    onClose();
    switch (result.type) {
      case 'user':
        navigate(`/admin/users/${result.id}`);
        break;
      case 'note':
        navigate(`/admin/notes?id=${result.id}`);
        break;
      case 'label':
        navigate(`/admin/labels?id=${result.id}`);
        break;
    }
  }, [navigate, onClose]);

  const getIcon = (type: string) => {
    switch (type) {
      case 'user': return <PersonIcon />;
      case 'note': return <NoteIcon />;
      case 'label': return <LabelIcon />;
      default: return <SearchIcon />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'user': return '用户';
      case 'note': return '笔记';
      case 'label': return '标签';
      default: return '';
    }
  };

  const getTypeColor = (type: string): 'primary' | 'secondary' | 'default' => {
    switch (type) {
      case 'user': return 'primary';
      case 'note': return 'secondary';
      case 'label': return 'default';
      default: return 'default';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % flatResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + flatResults.length) % flatResults.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < flatResults.length) {
        handleResultClick(flatResults[selectedIndex]);
      }
    }
  };

  const renderResults = () => {
    if (!results) {
      return keyword.trim() ? (
        <Box sx={{ p: 3, textAlign: 'center' }}>
          <CircularProgress size={24} />
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
            搜索中...
          </Typography>
        </Box>
      ) : null;
    }

    const { users, notes, labels } = results;
    const hasResults = users.length > 0 || notes.length > 0 || labels.length > 0;

    if (!hasResults) {
      return (
        <Box sx={{ p: 3, textAlign: 'center' }}>
          <Typography sx={{ color: 'text.secondary' }}>
            未找到相关结果
          </Typography>
        </Box>
      );
    }

    const renderGroup = (items: SearchResult[], title: string, startIndex: number) => {
      if (items.length === 0) return null;

      return (
        <Box key={title}>
          <Box sx={{ px: 2, py: 1, bgcolor: (t) => alpha(t.palette.text.primary, 0.03) }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              {title}
            </Typography>
          </Box>
          {items.map((item, idx) => {
            const globalIndex = startIndex + idx;
            const isSelected = globalIndex === selectedIndex;
            return (
              <SearchResultItem
                key={`${item.type}-${item.id}`}
                onClick={() => handleResultClick(item)}
                sx={isSelected ? { bgcolor: alpha('#1976d2', 0.12) } : {}}
              >
                <ListItemAvatar>
                  <Avatar
                    sx={{
                      width: 36,
                      height: 36,
                      bgcolor: alpha('#1976d2', 0.1),
                      color: '#1976d2',
                    }}
                  >
                    {item.avatar ? (
                      <img src={getAvatarUrl(item.avatar)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      getIcon(item.type)
                    )}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
                        {item.title}
                      </Typography>
                      <TypeChip
                        label={getTypeLabel(item.type)}
                        size="small"
                        color={getTypeColor(item.type)}
                        variant="outlined"
                      />
                    </Box>
                  }
                  secondary={
                    <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>
                      {item.subtitle || item.description}
                    </Typography>
                  }
                />
                <ArrowIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
              </SearchResultItem>
            );
          })}
        </Box>
      );
    };

    return (
      <List disablePadding>
        {renderGroup(users, '用户', 0)}
        {users.length > 0 && notes.length > 0 && <Divider />}
        {renderGroup(notes, '笔记', users.length)}
        {(users.length > 0 || notes.length > 0) && labels.length > 0 && <Divider />}
        {renderGroup(labels, '标签', users.length + notes.length)}
      </List>
    );
  };

  return (
    <Fade in={open}>
      <Overlay open={open} onClick={onClose}>
        <SearchWrapper onClick={(e) => e.stopPropagation()}>
          <TextField
            fullWidth
            inputRef={inputRef}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索用户、笔记、标签..."
            onKeyDown={handleKeyDown}
            autoComplete="off"
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon color="action" />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    {loading ? (
                      <CircularProgress size={20} />
                    ) : keyword ? (
                      <Box
                        component="span"
                        sx={{ cursor: 'pointer', display: 'flex' }}
                        onClick={() => setKeyword('')}
                      >
                        <ClearIcon fontSize="small" color="action" />
                      </Box>
                    ) : (
                      <ShortcutHint>Esc</ShortcutHint>
                    )}
                  </InputAdornment>
                ),
              },
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
                bgcolor: 'background.paper',
                fontSize: 16,
              },
              '& .MuiOutlinedInput-input': {
                py: 1.5,
              },
            }}
          />
          {(error || loading || (keyword.trim() && results)) && (
            <SearchResultsPaper>
              {error ? (
                <Box sx={{ p: 2, textAlign: 'center' }}>
                  <Typography color="error">{error}</Typography>
                </Box>
              ) : (
                renderResults()
              )}
            </SearchResultsPaper>
          )}
        </SearchWrapper>
      </Overlay>
    </Fade>
  );
}
