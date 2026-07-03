/**
 * 输入清理和验证工具
 * 用于防止XSS攻击、SQL注入和输入边界验证
 */

// 输入长度限制配置
export const INPUT_LIMITS = {
  USERNAME: { min: 2, max: 50 },
  EMAIL: { min: 5, max: 100 },
  PASSWORD: { min: 8, max: 16 },
  SEARCH_QUERY: { min: 0, max: 100 },
  NOTE_TITLE: { min: 1, max: 200 },
  NOTE_CONTENT: { min: 0, max: 10000 },
  LABEL_NAME: { min: 1, max: 50 },
  CONFIG_VALUE: { min: 0, max: 500 },
};

// 危险字符模式
const DANGEROUS_PATTERNS = [
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, // Script标签
  /javascript:/gi, // JavaScript协议
  /on\w+\s*=\s*["'][^"']*["']/gi, // 事件处理器
  /data:\s*text\/html/gi, // Data URI HTML
  /vbscript:/gi, // VBScript协议
  /expression\s*\(/gi, // CSS表达式
];

// SQL注入模式（用于前端警告，实际防护在后端）
// 注意：不使用 /g 标志，因为 .test() 会维护 lastIndex 状态导致交替返回 true/false
const SQL_INJECTION_PATTERNS = [
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|FETCH|DECLARE|TRUNCATE)\b)/i,
  /(--|\/\*|\*\/)/,
  /(\b(OR|AND)\b\s+\d+\s*=\s*\d+)/i,
];

/**
 * 清理HTML特殊字符，防止XSS
 */
export function sanitizeHtml(input: string): string {
  if (!input) return '';
  
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;',
    '`': '&#96;',
  };
  
  return input.replace(/[&<>"'`/]/g, (char) => map[char] || char);
}

/**
 * 清理输入，移除危险内容
 */
export function sanitizeInput(input: string): string {
  if (!input) return '';
  
  let sanitized = input;
  
  // 移除危险模式
  DANGEROUS_PATTERNS.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '');
  });
  
  // 移除HTML标签（保留内容）
  sanitized = sanitized.replace(/<[^>]*>/g, '');
  
  // 移除危险属性
  sanitized = sanitized.replace(/\s*on\w+\s*=\s*["'][^"']*["']/gi, '');
  
  return sanitized.trim();
}

/**
 * 清理搜索查询
 */
export function sanitizeSearchQuery(query: string): string {
  if (!query) return '';
  
  let sanitized = query;
  
  // 移除HTML标签
  sanitized = sanitized.replace(/<[^>]*>/g, '');
  
  // 移除危险属性
  sanitized = sanitized.replace(/\s*on\w+\s*=\s*["'][^"']*["']/gi, '');
  
  // 转义特殊字符（用于搜索显示）
  sanitized = sanitized.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
    };
    return map[char] || char;
  });
  
  return sanitized.trim();
}

/**
 * 检测SQL注入尝试（用于前端警告）
 */
export function detectSqlInjection(input: string): boolean {
  if (!input) return false;
  
  return SQL_INJECTION_PATTERNS.some(pattern => pattern.test(input));
}

/**
 * 验证输入长度
 */
export function validateInputLength(
  input: string,
  field: keyof typeof INPUT_LIMITS,
  required: boolean = true
): { valid: boolean; error?: string } {
  const limits = INPUT_LIMITS[field];
  
  if (!input || input.trim().length === 0) {
    if (required) {
      return { valid: false, error: `${field}不能为空` };
    }
    return { valid: true };
  }
  
  const trimmed = input.trim();
  
  if (trimmed.length < limits.min) {
    return { valid: false, error: `${field}长度不能少于${limits.min}个字符` };
  }
  
  if (trimmed.length > limits.max) {
    return { valid: false, error: `${field}长度不能超过${limits.max}个字符` };
  }
  
  return { valid: true };
}

/**
 * 验证邮箱格式
 */
export function validateEmail(email: string): { valid: boolean; error?: string } {
  if (!email || email.trim().length === 0) {
    return { valid: false, error: '邮箱不能为空' };
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return { valid: false, error: '请输入有效的邮箱地址' };
  }
  
  return { valid: true };
}

/**
 * 验证密码强度
 */
export function validatePassword(password: string): { valid: boolean; error?: string; strength?: 'weak' | 'medium' | 'strong' } {
  if (!password || password.length === 0) {
    return { valid: false, error: '密码不能为空' };
  }
  
  if (password.length < 8) {
    return { valid: false, error: '密码长度不能少于8个字符' };
  }
  
  if (password.length > 16) {
    return { valid: false, error: '密码长度不能超过16个字符' };
  }
  
  if (/\s/.test(password)) {
    return { valid: false, error: '密码不能包含空格' };
  }
  
  // 检查密码强度
  const hasNumber = /\d/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasUpperCase = /[A-Z]/.test(password);
  const hasSpecialChar = /[\W_]/.test(password);
  
  const strengthScore = [hasNumber, hasLowerCase, hasUpperCase, hasSpecialChar].filter(Boolean).length;
  
  if (strengthScore < 3) {
    return { valid: false, error: '密码必须包含数字、小写字母、大写字母、特殊字符中的至少三种' };
  }
  
  let strength: 'weak' | 'medium' | 'strong' = 'weak';
  if (strengthScore >= 4) {
    strength = 'strong';
  } else if (strengthScore >= 3) {
    strength = 'medium';
  }
  
  return { valid: true, strength };
}

/**
 * 截断文本到指定长度
 */
export function truncateText(text: string, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

/**
 * 安全地显示用户输入（防止XSS）
 */
export function safeDisplay(input: string): string {
  if (!input) return '';
  return sanitizeHtml(input);
}

/**
 * 批量清理对象中的字符串字段（支持嵌套对象和数组）
 */
export function sanitizeObject<T extends Record<string, any>>(obj: T): T {
  const sanitized: Record<string, any> = { ...obj };

  Object.keys(sanitized).forEach(key => {
    const value = sanitized[key];
    if (typeof value === 'string') {
      sanitized[key] = sanitizeInput(value);
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map(item =>
        typeof item === 'string'
          ? sanitizeInput(item)
          : (item && typeof item === 'object' && !Array.isArray(item))
            ? sanitizeObject(item)
            : item
      );
    } else if (value && typeof value === 'object') {
      sanitized[key] = sanitizeObject(value);
    }
  });

  return sanitized as T;
}