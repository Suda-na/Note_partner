/**
 * 中文翻译常量文件
 * 集中管理界面文本，便于后续国际化扩展
 */
const zhCN = {
  // 通用
  cancel: "取消",
  save: "保存",
  delete: "删除",
  edit: "编辑",
  close: "关闭",
  back: "返回",
  search: "搜索",
  loading: "加载中...",
  error: "出错了",
  retry: "重试",
  confirm: "确认",

  // 协作者
  collaborator: {
    title: "协作者",
    backToNote: "返回笔记",
    searchPlaceholder: "搜索姓名或邮箱...",
    searchAriaLabel: "搜索协作者",
    allAvailableUsers: "所有可用用户",
    noUsersFound: "未找到匹配的用户",
    owner: "所有者",
    removeCollaborator: "移除协作者",
    emailExists: "该邮箱已存在",
    addFailed: "添加协作者失败",
    removeFailed: "移除协作者失败",
    creatorOnly: "仅笔记创建者可以添加/移除协作者",
    noPermission: "您没有权限执行此操作",
    permissionEditable: "可编辑",
    permissionReadonly: "只读",
    confirmRemove: "确定要移除该协作者吗？",
    lastActive: "最后活跃",
    loadMore: "加载更多",
  },

  // 标签
  label: {
    addLabels: "添加标签",
  },

  // 笔记
  note: {
    title: "标题",
  },

  // 日期
  date: {
    today: "今天",
    yesterday: "昨天",
    format: "M月d日 HH:mm",
  },

  // 搜索
  searchNote: "搜索标题或内容",
  noMatchFound: "未找到匹配的笔记",
  tryOtherKeyword: "尝试使用其他关键词搜索",
  matchCount: "找到 {count} 条匹配笔记",

  // 错误边界
  errorBoundary: {
    title: "出了点问题",
    description: "页面遇到了一个错误，请尝试刷新页面。",
    refresh: "刷新页面",
    copyError: "复制错误信息",
    copied: "已复制",
    reportError: "报告问题",
    errorId: "错误ID",
    developerInfo: "开发者信息",
  },

  // Toast 通知
  toast: {
    success: "操作成功",
    error: "操作失败",
    warning: "警告",
    info: "提示",
    networkError: "网络连接失败，请检查网络",
    serverError: "服务器错误，请稍后重试",
    unauthorized: "登录已过期，请重新登录",
    forbidden: "没有权限执行此操作",
    notFound: "请求的资源不存在",
    validationError: "输入数据有误，请检查",
    timeout: "请求超时，请稍后重试",
    unknown: "发生未知错误",
  },

  // API 错误消息
  apiError: {
    400: "请求参数错误",
    401: "未授权，请重新登录",
    403: "拒绝访问",
    404: "资源不存在",
    500: "服务器内部错误",
    502: "网关错误",
    503: "服务不可用",
    504: "网关超时",
    network: "网络连接失败",
    timeout: "请求超时",
  },

  // 错误日志
  errorLog: {
    title: "错误日志",
    clear: "清空日志",
    export: "导出日志",
    stats: "错误统计",
    total: "总错误数",
    last24Hours: "最近24小时",
    byType: "按类型",
    bySeverity: "按严重程度",
    api: "API错误",
    component: "组件错误",
    network: "网络错误",
    unknown: "未知错误",
    low: "低",
    medium: "中",
    high: "高",
    critical: "严重",
  },
} as const;

export default zhCN;
