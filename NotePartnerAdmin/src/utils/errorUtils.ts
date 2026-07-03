/**
 * 统一错误消息提取工具
 * 支持 axios 错误、RTK Query 错误、原生 Error、字符串等多种错误形态
 */

const STATUS_MESSAGES: Record<number, string> = {
  400: '请求参数错误',
  401: '未授权，请重新登录',
  403: '拒绝访问',
  404: '资源不存在',
  500: '服务器内部错误',
  502: '网关错误',
  503: '服务不可用',
};

export function extractErrorMessage(error: unknown): string {
  if (!error) {
    return '发生未知错误';
  }

  if (typeof error === 'string') {
    return error;
  }

  if (error instanceof Error) {
    return error.message || '发生错误';
  }

  if (typeof error === 'object' && error !== null) {
    const err = error as Record<string, unknown>;

    // axios 错误形态：error.response.data.{object|message|error|msg}
    if ('response' in err && err.response && typeof err.response === 'object') {
      const response = err.response as Record<string, unknown>;
      if ('data' in response && response.data) {
        const data = response.data as Record<string, unknown>;
        if (typeof data === 'string') {
          return data;
        }
        if (typeof data === 'object' && data !== null) {
          if ('object' in data && typeof data.object === 'string') {
            return data.object;
          }
          if ('message' in data && typeof data.message === 'string') {
            return data.message;
          }
          if ('error' in data && typeof data.error === 'string') {
            return data.error;
          }
          if ('msg' in data && typeof data.msg === 'string') {
            return data.msg;
          }
        }
      }
      // axios 网络错误 / 超时
      if ('status' in response) {
        const status = response.status;
        if (status === 0 || status === undefined) {
          return '网络连接失败，请检查网络';
        }
      }
    }

    // RTK Query 错误形态：error.data.{object|message|error|msg}
    if ('data' in err && err.data) {
      const data = err.data as Record<string, unknown>;
      if (typeof data === 'string') {
        return data;
      }
      if (typeof data === 'object' && data !== null) {
        if ('object' in data && typeof data.object === 'string') {
          return data.object;
        }
        if ('message' in data && typeof data.message === 'string') {
          return data.message;
        }
        if ('error' in data && typeof data.error === 'string') {
          return data.error;
        }
        if ('msg' in data && typeof data.msg === 'string') {
          return data.msg;
        }
      }
    }

    if ('message' in err && typeof err.message === 'string') {
      return err.message;
    }

    if ('error' in err && typeof err.error === 'string') {
      return err.error;
    }

    if ('status' in err) {
      const status = err.status;
      if (typeof status === 'number') {
        return STATUS_MESSAGES[status] || `请求失败 (${status})`;
      }
      if (typeof status === 'string') {
        return `请求失败：${status}`;
      }
    }
  }

  return '发生未知错误';
}
