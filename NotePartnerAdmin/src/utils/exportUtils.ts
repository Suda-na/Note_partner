import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { STATUS_MAP, ROLE_LABEL_MAP } from './constants';

export interface ExportColumn {
  key: string;
  header: string;
  formatter?: (value: unknown, row: Record<string, unknown>) => string;
}

/**
 * 导出数据为Excel文件
 */
export function exportToExcel(
  data: Record<string, unknown>[],
  columns: ExportColumn[],
  filename: string
) {
  // 根据列配置提取和格式化数据
  const formattedData = data.map(row => {
    const newRow: Record<string, any> = {};
    columns.forEach(col => {
      newRow[col.header] = col.formatter ? col.formatter(row[col.key], row) : row[col.key] ?? '';
    });
    return newRow;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedData);

  // 设置列宽
  const colWidths = columns.map(col => ({
    wch: Math.max(col.header.length * 2, 12),
  }));
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');

  const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([excelBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  saveAs(blob, `${filename}.xlsx`);
}

/**
 * 导出数据为CSV文件
 */
export function exportToCsv(
  data: Record<string, unknown>[],
  columns: ExportColumn[],
  filename: string
) {
  // 根据列配置提取和格式化数据
  const headers = columns.map(col => col.header);
  const rows = data.map(row =>
    columns.map(col => {
      const value = col.formatter ? col.formatter(row[col.key], row) : row[col.key] ?? '';
      // CSV转义：处理包含逗号、引号、换行的字段
      const strValue = String(value);
      if (strValue.includes(',') || strValue.includes('"') || strValue.includes('\n')) {
        return `"${strValue.replace(/"/g, '""')}"`;
      }
      return strValue;
    })
  );

  // 添加BOM头支持中文
  const BOM = '\uFEFF';
  const csvContent = BOM + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });

  saveAs(blob, `${filename}.csv`);
}

/**
 * 格式化角色显示
 */
export function formatRole(role: string): string {
  return ROLE_LABEL_MAP[role] || role;
}

/**
 * 格式化状态显示
 */
export function formatStatus(status: string): string {
  return STATUS_MAP[status]?.label ?? status;
}

/**
 * 格式化日期显示
 */
export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}
