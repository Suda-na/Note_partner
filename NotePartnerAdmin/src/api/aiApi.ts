import adminApi from './adminApi';

// ==================== AI 配置 ====================

export interface AIConfig {
  ai_provider: string;
  ai_base_url: string;
  ai_api_key: string;
  ai_model_name: string;
  ai_temperature: string;
  ai_max_tokens: string;
  ai_summary_enabled: string;
  ai_search_enabled: string;
  ai_assistant_enabled: string;
  ai_auto_tag_enabled: string;
  ai_daily_limit_per_user: string;
  ai_content_review_enabled: string;
}

export interface TestConnectionResult {
  success: boolean;
  message: string;
  provider?: string;
  baseUrl?: string;
  modelName?: string;
  statusCode?: number;
}

export const getAIConfig = () =>
  adminApi.get<AIConfig>('/admin/ai-config');

export const updateAIConfig = (configs: Record<string, string>) =>
  adminApi.put<{ message: string }>('/admin/ai-config', configs);

export const testAIConnection = () =>
  adminApi.post<TestConnectionResult>('/admin/ai-config/test-connection');

// ==================== AI 用量统计 ====================

export interface AIUsageStats {
  totalCalls: number;
  successCalls: number;
  failCalls: number;
  totalCost: number;
  totalTokens: number;
  byFeature: Array<{
    featureType: string;
    featureTypeLabel?: string;
    count: number;
    tokens: number;
    cost: number;
  }>;
  dailyUsage: Array<{
    date: string;
    count: number;
    tokens: number;
    cost: number;
  }>;
  topUsers: Array<{
    userId: number;
    fullName: string;
    email: string;
    count: number;
    tokens: number;
    cost: number;
  }>;
}

export const getAIUsageStats = (days: number = 7) =>
  adminApi.get<AIUsageStats>('/admin/ai-usage/stats', { params: { days } });

// ==================== 用户行为分析 ====================

export interface UserAnalytics {
  dau: number;
  wau: number;
  mau: number;
  dauTrend: Array<{ date: string; count: number }>;
  actionDistribution: Array<{ action: string; count: number }>;
  featureUsage: Array<{ feature: string; count: number }>;
  mostActiveUsers: Array<{ userId: number; fullName: string; email: string; count: number }>;
  retentionData: Array<{
    date: string;
    cohortUsers: number;
    retention1d?: number;
    retention7d?: number;
    retention30d?: number;
    retainedUsers1d?: number;
    retainedUsers7d?: number;
    retainedUsers30d?: number;
  }>;
  retentionSummary: {
    avgRetention1d: number;
    avgRetention7d: number;
    avgRetention30d: number;
    dataPoints1d: number;
    dataPoints7d: number;
    dataPoints30d: number;
  };
}

export const getUserAnalytics = (days: number = 7) =>
  adminApi.get<UserAnalytics>('/admin/analytics/users', { params: { days } });

export interface RetentionAnalysisResult {
  success: boolean;
  analysis?: string;
  error?: string;
  message: string;
}

export const analyzeRetentionWithAI = (prompt: string) =>
  adminApi.post<RetentionAnalysisResult>('/admin/analytics/retention-ai', { prompt });

// ==================== 内容审核 ====================

export interface ContentReviewItem {
  id: number;
  title: string;
  content: string;
  createdBy: string;
  createdAt: string;
  reviewStatus: string;
}

export interface ContentReviewPage {
  content: ContentReviewItem[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
}

export interface ModerationResult {
  noteId: number;
  title: string;
  type: string;
  confidence: number;
  reason: string;
}

export const getContentForReview = (page: number = 0, size: number = 10) =>
  adminApi.get<ContentReviewPage>('/admin/content-review', { params: { page, size } });

export const moderateContent = (noteId: number) =>
  adminApi.post<ModerationResult>(`/admin/content-review/${noteId}/moderate`);

export const updateReviewStatus = (noteId: number, status: string) =>
  adminApi.put<{ message: string }>(`/admin/content-review/${noteId}/status`, { status });

export interface KeywordRule {
  id: number;
  ruleType: string;
  title: string;
  description: string;
  keywords: string[];
  color: string;
  enabled: boolean;
  sortOrder: number;
}

export const getKeywordRules = () =>
  adminApi.get<KeywordRule[]>('/admin/keyword-rules');

export const getAllKeywordRules = () =>
  adminApi.get<KeywordRule[]>('/admin/keyword-rules/all');

export const createKeywordRule = (rule: Omit<KeywordRule, 'id'>) =>
  adminApi.post<KeywordRule>('/admin/keyword-rules', rule);

export const updateKeywordRule = (ruleId: number, rule: Partial<KeywordRule>) =>
  adminApi.put<KeywordRule>(`/admin/keyword-rules/${ruleId}`, rule);

export const deleteKeywordRule = (ruleId: number) =>
  adminApi.delete<{ message: string }>(`/admin/keyword-rules/${ruleId}`);

export interface BatchModerateResult {
  totalModerated: number;
  spamCount: number;
  inappropriateCount: number;
  normalCount: number;
  results: ModerationResult[];
}

export const batchModeratePending = () =>
  adminApi.post<BatchModerateResult>('/admin/content-review/batch-moderate');
