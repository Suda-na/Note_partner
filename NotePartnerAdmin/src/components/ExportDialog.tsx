import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Typography, Box, FormControl, FormLabel,
  RadioGroup, FormControlLabel, Radio, Checkbox,
  FormGroup, Divider, LinearProgress, Chip, Stack,
  alpha, useTheme
} from '@mui/material';
import {
  FileDownload as FileDownloadIcon,
  TableChart as ExcelIcon,
  Description as CsvIcon,
  Close as CloseIcon,
  CheckCircle as CheckIcon
} from '@mui/icons-material';

export interface ExportField {
  key: string;
  label: string;
  defaultChecked?: boolean;
}

export interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  onExport: (options: ExportOptions) => Promise<void>;
  title?: string;
  fields: ExportField[];
  totalCount: number;
  filteredCount?: number;
  currentPageSize?: number;
}

export interface ExportOptions {
  format: 'xlsx' | 'csv';
  range: 'current' | 'filtered' | 'all';
  fields: string[];
}

export default function ExportDialog({
  open,
  onClose,
  onExport,
  title = '导出数据',
  fields,
  totalCount,
  filteredCount,
  currentPageSize = 10,
}: ExportDialogProps) {
  const theme = useTheme();
  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [range, setRange] = useState<'current' | 'filtered' | 'all'>('filtered');
  const [selectedFields, setSelectedFields] = useState<string[]>(
    fields.filter(f => f.defaultChecked !== false).map(f => f.key)
  );
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);

  const handleFieldToggle = (key: string) => {
    setSelectedFields(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleSelectAll = () => {
    setSelectedFields(fields.map(f => f.key));
  };

  const handleDeselectAll = () => {
    setSelectedFields([]);
  };

  const getExportCount = () => {
    switch (range) {
      case 'current': return currentPageSize;
      case 'filtered': return filteredCount ?? totalCount;
      case 'all': return totalCount;
    }
  };

  const handleExport = async () => {
    if (selectedFields.length === 0) return;
    setExporting(true);
    try {
      await onExport({ format, range, fields: selectedFields });
      setExported(true);
      setTimeout(() => {
        setExported(false);
        onClose();
      }, 1500);
    } catch {
      // Error handled by parent
    } finally {
      setExporting(false);
    }
  };

  const handleClose = () => {
    if (!exporting) {
      setExported(false);
      onClose();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          },
        },
      }}
    >
      {/* 顶部装饰条 */}
      <Box
        sx={{
          height: 4,
          background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.primary.light})`,
        }}
      />

      <DialogTitle component="div" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: alpha(theme.palette.primary.main, 0.1),
          }}
        >
          <FileDownloadIcon sx={{ color: 'primary.main', fontSize: 22 }} />
        </Box>
        <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>{title}</Typography>
        <Chip
          label={`共 ${totalCount} 条`}
          size="small"
          color="primary"
          variant="outlined"
        />
      </DialogTitle>

      <DialogContent sx={{ pt: 2 }}>
        {exported ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 4 }}>
            <CheckIcon sx={{ fontSize: 64, color: 'success.main', mb: 2 }} />
            <Typography variant="h6" sx={{ fontWeight: 600, color: 'success.main' }}>
              导出成功！
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              文件已开始下载
            </Typography>
          </Box>
        ) : (
          <>
            {/* 导出格式 */}
            <FormControl component="fieldset" sx={{ mb: 3 }}>
              <FormLabel component="legend" sx={{ fontWeight: 600, fontSize: '0.875rem', mb: 1 }}>
                导出格式
              </FormLabel>
              <RadioGroup
                row
                value={format}
                onChange={(e) => setFormat(e.target.value as 'xlsx' | 'csv')}
              >
                <FormControlLabel
                  value="xlsx"
                  control={<Radio size="small" />}
                  label={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <ExcelIcon sx={{ fontSize: 18, color: '#217346' }} />
                      <Typography variant="body2">Excel (.xlsx)</Typography>
                    </Box>
                  }
                />
                <FormControlLabel
                  value="csv"
                  control={<Radio size="small" />}
                  label={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CsvIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                      <Typography variant="body2">CSV (.csv)</Typography>
                    </Box>
                  }
                />
              </RadioGroup>
            </FormControl>

            <Divider sx={{ my: 2 }} />

            {/* 导出范围 */}
            <FormControl component="fieldset" sx={{ mb: 3 }}>
              <FormLabel component="legend" sx={{ fontWeight: 600, fontSize: '0.875rem', mb: 1 }}>
                导出范围
              </FormLabel>
              <RadioGroup
                value={range}
                onChange={(e) => setRange(e.target.value as 'current' | 'filtered' | 'all')}
              >
                <FormControlLabel
                  value="current"
                  control={<Radio size="small" />}
                  label={
                    <Typography variant="body2">
                      当前页数据
                      <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                        (约 {currentPageSize} 条)
                      </Typography>
                    </Typography>
                  }
                />
                <FormControlLabel
                  value="filtered"
                  control={<Radio size="small" />}
                  label={
                    <Typography variant="body2">
                      筛选后数据
                      <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                        ({filteredCount ?? totalCount} 条)
                      </Typography>
                    </Typography>
                  }
                />
                <FormControlLabel
                  value="all"
                  control={<Radio size="small" />}
                  label={
                    <Typography variant="body2">
                      全部数据
                      <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                        ({totalCount} 条)
                      </Typography>
                    </Typography>
                  }
                />
              </RadioGroup>
            </FormControl>

            <Divider sx={{ my: 2 }} />

            {/* 导出字段 */}
            <FormControl component="fieldset" fullWidth>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <FormLabel component="legend" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                  导出字段
                </FormLabel>
                <Stack direction="row" spacing={1}>
                  <Button size="small" onClick={handleSelectAll} sx={{ minWidth: 'auto', fontSize: '0.75rem' }}>
                    全选
                  </Button>
                  <Button size="small" onClick={handleDeselectAll} sx={{ minWidth: 'auto', fontSize: '0.75rem' }}>
                    全不选
                  </Button>
                </Stack>
              </Box>
              <FormGroup>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.5 }}>
                  {fields.map((field) => (
                    <FormControlLabel
                      key={field.key}
                      control={
                        <Checkbox
                          size="small"
                          checked={selectedFields.includes(field.key)}
                          onChange={() => handleFieldToggle(field.key)}
                        />
                      }
                      label={<Typography variant="body2">{field.label}</Typography>}
                    />
                  ))}
                </Box>
              </FormGroup>
              {selectedFields.length === 0 && (
                <Typography variant="caption" color="error" sx={{ mt: 1 }}>
                  请至少选择一个导出字段
                </Typography>
              )}
            </FormControl>

            {/* 进度条 */}
            {exporting && (
              <Box sx={{ mt: 2 }}>
                <LinearProgress sx={{ borderRadius: 1, height: 6 }} />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block', textAlign: 'center' }}>
                  正在导出 {getExportCount()} 条数据...
                </Typography>
              </Box>
            )}
          </>
        )}
      </DialogContent>

      {!exported && (
        <DialogActions sx={{ px: 3, pb: 3, pt: 1, gap: 1 }}>
          <Button
            onClick={handleClose}
            disabled={exporting}
            startIcon={<CloseIcon />}
            sx={{
              borderRadius: 2,
              px: 3,
              textTransform: 'none',
              fontWeight: 600,
              color: 'text.secondary',
            }}
          >
            取消
          </Button>
          <Button
            onClick={handleExport}
            variant="contained"
            disabled={exporting || selectedFields.length === 0}
            startIcon={<FileDownloadIcon />}
            sx={{
              borderRadius: 2,
              px: 3,
              textTransform: 'none',
              fontWeight: 600,
              minWidth: 120,
              '&:hover': {
                boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, 0.4)}`,
              },
            }}
          >
            {exporting ? '导出中...' : '开始导出'}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
