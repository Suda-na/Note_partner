export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ERROR_MESSAGE_MAP: Record<string, string> = {
  'The username or password is incorrect': '邮箱或密码错误',
  'USERNAME_OR_PASSWORD_INCORRECT': '邮箱或密码错误',
  'User already exists with this email': '邮箱已被注册',
  'USER_ALREADY_EXIST': '邮箱已被注册',
  '该账号不是管理员账号': '此账号不是管理员账号，无法登录管理后台',
  'User not found': '用户不存在',
  'USER_NOT_FOUND': '用户不存在',
  'The account is locked': '账号已被锁定',
  'ACCOUNT_IS_LOCKED': '账号已被锁定',
  'User is Inactive': '账号已被禁用',
  'USER_IS_INACTIVE': '账号已被禁用',
};

export function mapErrorMessage(message: string): string {
  if (ERROR_MESSAGE_MAP[message]) {
    return ERROR_MESSAGE_MAP[message];
  }
  if (message.toLowerCase().includes('password') && message.toLowerCase().includes('incorrect')) {
    return '邮箱或密码错误';
  }
  if (message.toLowerCase().includes('already exists')) {
    return '邮箱已被注册';
  }
  if (message.toLowerCase().includes('not found')) {
    return '用户不存在';
  }
  return message;
}
