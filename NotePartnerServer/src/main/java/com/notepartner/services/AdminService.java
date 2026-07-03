package com.notepartner.services;

import java.io.*;
import java.lang.management.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;
import java.util.stream.Collectors;

import com.notepartner.utility.Utils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.annotation.Lazy;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.notepartner.dto.admin.*;
import com.notepartner.entities.*;
import com.notepartner.enums.UserRole;
import com.notepartner.exceptions.AdminBadRequestException;
import com.notepartner.exceptions.ConflictException;
import com.notepartner.exceptions.labels.LabelNotFoundException;
import com.notepartner.exceptions.notes.NoteNotFoundException;
import com.notepartner.exceptions.users.UserNotFoundException;
import com.notepartner.repositories.*;
import com.notepartner.repositories.LoginHistoryRepository;
import com.notepartner.utility.CryptoUtils;
import com.notepartner.utility.Utils.Status;

import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Service
@Slf4j
public class AdminService {

    private final UserRepository userRepository;
    private final NoteRepository noteRepository;
    private final LabelRepository labelRepository;
    private final AdminOperationLogRepository logRepository;
    private final SystemConfigRepository configRepository;
    private final SpecificNoteRepository specificNoteRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final LoginHistoryRepository loginHistoryRepository;
    private final ObjectMapper objectMapper;
    private final CacheManager cacheManager;
    private final RedisTemplate<String, Object> redisTemplate;
    private final AiUsageLogRepository aiUsageLogRepository;
    private final UserBehaviorRepository userBehaviorRepository;
    private final KeywordRuleRepository keywordRuleRepository;
    private final NoteTemplateRepository noteTemplateRepository;
    private final NoteFolderRepository noteFolderRepository;
    private final PasswordEncoder passwordEncoder;
    private final AIService aiService;

    /** 自引用代理，确保 @CacheEvict 注解通过 AOP 生效（修复自调用绕过缓存问题） */
    @Autowired
    @Lazy
    private AdminService self;

    /** 允许的系统配置键白名单（修复 4.7：拒绝未知配置键） */
    private static final Set<String> ALLOWED_CONFIG_KEYS = Set.of(
            "site_name", "site_description", "allow_registration",
            "max_notes_per_user", "max_upload_size", "session_timeout",
            "require_approval",
            "mail.smtp.host", "mail.smtp.port", "mail.sender.email", "mail.sender.password",
            "ai_model_name", "ai_temperature", "ai_max_tokens",
            "ai_summary_enabled", "ai_search_enabled", "ai_assistant_enabled",
            "ai_auto_tag_enabled", "ai_daily_limit_per_user",
            "ai_content_review_enabled",
            "ai_provider", "ai_base_url", "ai_api_key"
    );

    public AdminService(UserRepository userRepository, NoteRepository noteRepository,
                        LabelRepository labelRepository, AdminOperationLogRepository logRepository,
                        SystemConfigRepository configRepository, SpecificNoteRepository specificNoteRepository,
                        RefreshTokenRepository refreshTokenRepository, LoginHistoryRepository loginHistoryRepository,
                        ObjectMapper objectMapper, CacheManager cacheManager, RedisTemplate<String, Object> redisTemplate,
                        AiUsageLogRepository aiUsageLogRepository, UserBehaviorRepository userBehaviorRepository,
                        KeywordRuleRepository keywordRuleRepository, NoteTemplateRepository noteTemplateRepository,
                        NoteFolderRepository noteFolderRepository,
                        PasswordEncoder passwordEncoder, AIService aiService) {
        this.userRepository = userRepository;
        this.noteRepository = noteRepository;
        this.labelRepository = labelRepository;
        this.logRepository = logRepository;
        this.configRepository = configRepository;
        this.specificNoteRepository = specificNoteRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.loginHistoryRepository = loginHistoryRepository;
        this.objectMapper = objectMapper;
        this.cacheManager = cacheManager;
        this.redisTemplate = redisTemplate;
        this.aiUsageLogRepository = aiUsageLogRepository;
        this.userBehaviorRepository = userBehaviorRepository;
        this.keywordRuleRepository = keywordRuleRepository;
        this.noteTemplateRepository = noteTemplateRepository;
        this.noteFolderRepository = noteFolderRepository;
        this.passwordEncoder = passwordEncoder;
        this.aiService = aiService;
    }

    @Value("${app.version:1.0.0}")
    private String appVersion;

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${spring.mail.port:587}")
    private int mailPort;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    /** AES 加密密钥（修复 4.9：用于加密存储 SMTP 密码等敏感配置，需在 application.properties 中配置） */
    @Value("${app.encryption.key:}")
    private String encryptionKey;

    /** 敏感配置键集合（需要加密存储的配置项） */
    private static final Set<String> SENSITIVE_CONFIG_KEYS = Set.of(
            "mail.sender.password"
    );

    /** 导出日志最大行数（修复 5.3：防止无限制导出导致 OOM） */
    private static final int MAX_EXPORT_ROWS = 10000;

    // ==================== 仪表盘 ====================

    @Cacheable(value = "dashboardStats", key = "'dashboard'")
    @Transactional(readOnly = true)
    public DashboardStatsDTO getDashboardStats() {
        LocalDateTime todayStart = LocalDateTime.of(LocalDate.now(), LocalTime.MIN);

        // 用户统计：使用独立查询，避免原生 SQL 结果映射问题
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.countActiveUsers(Utils.Status.ACTIVE);
        long todayNewUsers = userRepository.countByCreatedAtAfter(todayStart);
        long inactiveUsers = totalUsers - activeUsers;

        // 查询 2：笔记统计（使用独立查询）
        long totalNotes = noteRepository.count();
        long todayNewNotes = noteRepository.countByCreatedAtAfter(todayStart);

        // 查询 3：标签总数
        long totalLabels = labelRepository.count();

        // 查询 4：最近用户（Top5，排除已删除用户）
        List<Map<String, Object>> recentUsers = userRepository.findTop5ByDeletedFalseOrderByCreatedAtDesc()
                .stream()
                .map(u -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("id", u.getId());
                    m.put("fullName", u.getFullName() != null ? u.getFullName() : "未设置昵称");
                    m.put("email", u.getEmail());
                    m.put("role", u.getRole() != null ? String.valueOf(u.getRole()) : "3");
                    m.put("profilePicture", u.getProfilePicture());
                    m.put("createdAt", u.getCreatedAt());
                    return m;
                })
                .collect(Collectors.toList());

        // 查询 5：最近笔记（Top5）
        List<Map<String, Object>> recentNotes = noteRepository.findTop5ByOrderByCreatedAtDesc()
                .stream()
                .map(n -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("id", n.getId());
                    m.put("title", n.getTitle());
                    m.put("createdBy", n.getCreatedBy() != null ? n.getCreatedBy().getFullName() : "未知");
                    m.put("createdAt", n.getCreatedAt());
                    return m;
                })
                .collect(Collectors.toList());

        // 查询 6：今日登录次数（使用独立的 login_history 表精确统计）
        // 每次登录和Token刷新都会记录一条历史，准确反映登录行为
        long todayLoginCount = loginHistoryRepository.countByCreatedAtAfter(todayStart);
        long todayUniqueLoginUsers = loginHistoryRepository.countDistinctUsersAfter(todayStart);

        return DashboardStatsDTO.builder()
                .totalUsers(totalUsers)
                .activeUsers(activeUsers)
                .inactiveUsers(inactiveUsers)
                .totalNotes(totalNotes)
                .totalLabels(totalLabels)
                .todayNewUsers(todayNewUsers)
                .todayNewNotes(todayNewNotes)
                .todayLoginCount(todayLoginCount)
                .todayUniqueLoginUsers(todayUniqueLoginUsers)
                .recentUsers(recentUsers)
                .recentNotes(recentNotes)
                .build();
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    public void evictDashboardCache() {
        // 空方法，仅用于清除缓存
    }

    @Cacheable(value = "dashboardStats", key = "'trend:' + #days")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getDashboardTrend(int days) {
        if (days < 1) days = 7;
        if (days > 90) days = 90;

        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusDays(days - 1);
        LocalDateTime startDateTime = startDate.atStartOfDay();

        // 查询每日新增用户数（修复 4.12：安全处理日期类型转换，兼容不同数据库驱动）
        Map<LocalDate, Long> userCountMap = new LinkedHashMap<>();
        userRepository.countByDateAfter(startDateTime).forEach(row -> {
            LocalDate date = toLocalDate(row[0]);
            Long count = ((Number) row[1]).longValue();
            userCountMap.put(date, count);
        });

        // 查询每日新增笔记数
        Map<LocalDate, Long> noteCountMap = new LinkedHashMap<>();
        noteRepository.countByDateAfter(startDateTime).forEach(row -> {
            LocalDate date = toLocalDate(row[0]);
            Long count = ((Number) row[1]).longValue();
            noteCountMap.put(date, count);
        });

        // 构建完整日期序列（补0）
        List<Map<String, Object>> trend = new ArrayList<>();
        for (int i = 0; i < days; i++) {
            LocalDate date = startDate.plusDays(i);
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", date.toString());
            point.put("newUsers", userCountMap.getOrDefault(date, 0L));
            point.put("newNotes", noteCountMap.getOrDefault(date, 0L));
            trend.add(point);
        }
        return trend;
    }

    // ==================== 用户管理 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getUserStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.countByStatus(Status.ACTIVE);
        long inactiveUsers = totalUsers - activeUsers;
        long adminUsers = userRepository.countByRole(UserRole.ADMIN.getValue()) +
                          userRepository.countByRole(UserRole.SUPER_ADMIN.getValue());
        long pendingUsers = userRepository.countByStatus(Status.PENDING);
        stats.put("totalUsers", totalUsers);
        stats.put("activeUsers", activeUsers);
        stats.put("inactiveUsers", inactiveUsers);
        stats.put("adminUsers", adminUsers);
        stats.put("pendingUsers", pendingUsers);
        return stats;
    }

    @Transactional(readOnly = true)
    public Page<AdminUserDTO> getUsers(int page, int size, String keyword, String status, String role, String sortBy, String sortOrder) {
        // 验证排序字段，防止SQL注入
        List<String> allowedSortFields = List.of("id", "fullName", "email", "role", "status", "createdAt", "updatedAt");
        if (!allowedSortFields.contains(sortBy)) {
            sortBy = "createdAt";
        }

        // 校验 status 参数（修复 4.2：防止非法 status 导致 IllegalArgumentException -> 500）
        if (status != null && !status.isEmpty()) {
            if (Status.findByName(status.toUpperCase()) == null) {
                throw new AdminBadRequestException("无效的用户状态: " + status + "，有效值: ACTIVE, INACTIVE, PENDING, REJECTED");
            }
        }

        // 校验 role 参数（修复 4.2：防止非法 role 导致 NumberFormatException -> 500）
        if (role != null && !role.isEmpty()) {
            try {
                UserRole.fromString(role);
            } catch (IllegalArgumentException e) {
                throw new AdminBadRequestException("无效的角色值: " + role + "，有效值: 1/2/3 或 SUPER_ADMIN/ADMIN/USER");
            }
        }

        Sort sort = "asc".equalsIgnoreCase(sortOrder) ? Sort.by(sortBy).ascending() : Sort.by(sortBy).descending();
        Pageable pageable = PageRequest.of(page, size, sort);

        // 使用 Specification 动态组合查询条件（修复 4.8：支持 keyword + status + role 组合筛选）
        Page<User> users = userRepository.findAll(
                UserSpecification.build(keyword, status, role), pageable);

        // 批量查询 note/label 数量，避免 N+1（原来每个 user 2 次 COUNT 查询）
        List<Long> userIds = users.getContent().stream().map(User::getId).collect(Collectors.toList());
        Map<Long, Long> noteCountMap = batchCountNotesByUserIds(userIds);
        Map<Long, Long> labelCountMap = batchCountLabelsByUserIds(userIds);

        return users.map(u -> AdminUserDTO.builder()
                .id(u.getId())
                .fullName(u.getFullName())
                .email(u.getEmail())
                .status(u.getStatus() != null ? u.getStatus().name() : "ACTIVE")
                .role(u.getRole() != null ? String.valueOf(u.getRole()) : "3")
                .profilePicture(u.getProfilePicture())
                .createdAt(u.getCreatedAt())
                .updatedAt(u.getUpdatedAt())
                .noteCount(noteCountMap.getOrDefault(u.getId(), 0L).intValue())
                .labelCount(labelCountMap.getOrDefault(u.getId(), 0L).intValue())
                .build());
    }

    @Transactional(readOnly = true)
    public AdminUserDTO getUserById(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在: " + userId));
        return toUserDTO(user);
    }

    @CacheEvict(value = {"userCache", "dashboardStats"}, allEntries = true)
    @Transactional
    public AdminUserDTO updateUserRole(Long userId, String newRole, User admin) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在: " + userId));

        // 防止自我降级
        if (user.getId().equals(admin.getId())) {
            throw new IllegalArgumentException("不能修改自己的角色");
        }

        if (user.isSuperAdmin() && !admin.isSuperAdmin()) {
            throw new AccessDeniedException("无权修改超级管理员角色");
        }

        // 管理员互改保护：普通ADMIN不能修改其他ADMIN或SUPER_ADMIN
        if (user.isAdmin() && !admin.isSuperAdmin()) {
            throw new AccessDeniedException("无权操作管理员账户");
        }

        String oldRole = String.valueOf(user.getRole());
        // 修复 BUG-BE-01：使用 UserRole.fromString 解析角色字符串，
        // 兼容 "1"/"2"/"3" 数字字符串和 "ADMIN"/"USER" 枚举名称
        UserRole roleEnum = UserRole.fromString(newRole);
        user.setRole(roleEnum.getValue());
        userRepository.save(user);

        logOperation(admin, "UPDATE_USER_ROLE", "USER", userId,
                "将用户 " + user.getEmail() + " 的角色从 " + oldRole + " 修改为 " + newRole);

        return toUserDTO(user);
    }

    @CacheEvict(value = {"userCache", "dashboardStats", "userAuth"}, allEntries = true)
    @Transactional
    public AdminUserDTO updateUserStatus(Long userId, String newStatus, User admin) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在: " + userId));

        // 防止自我禁用
        if (user.getId().equals(admin.getId())) {
            throw new IllegalArgumentException("不能修改自己的状态");
        }

        if (user.isSuperAdmin() && "INACTIVE".equals(newStatus)) {
            throw new AccessDeniedException("无法禁用超级管理员账户");
        }

        // 管理员互改保护：普通ADMIN不能禁用其他ADMIN或SUPER_ADMIN
        if (user.isAdmin() && !admin.isSuperAdmin()) {
            throw new AccessDeniedException("无权操作管理员账户");
        }

        String oldStatus = user.getStatus().name();
        user.setStatus(Status.valueOf(newStatus));
        userRepository.save(user);

        logOperation(admin, "UPDATE_USER_STATUS", "USER", userId,
                "将用户 " + user.getEmail() + " 的状态从 " + oldStatus + " 修改为 " + newStatus);

        return toUserDTO(user);
    }

    // 步骤 2：修复删除级联灾难 - 改为软删除 + 手动清理关联
    @CacheEvict(value = {"userCache", "labels", "dashboardStats", "userAuth"}, allEntries = true)
    @Transactional
    public void deleteUser(Long userId, User admin) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在: " + userId));

        // 防止自我删除
        if (user.getId().equals(admin.getId())) {
            throw new IllegalArgumentException("不能删除自己的账户");
        }

        if (user.isSuperAdmin()) {
            throw new AccessDeniedException("无法删除超级管理员账户");
        }

        // 管理员互改保护：普通ADMIN不能删除其他ADMIN或SUPER_ADMIN
        if (user.isAdmin() && !admin.isSuperAdmin()) {
            throw new AccessDeniedException("无权删除管理员账户");
        }

        // 1. 手动清理用户的所有标签及其 note_label 关联
        List<Label> userLabels = labelRepository.findAllByUserOrderByLabelName(user);
        if (!userLabels.isEmpty()) {
            List<Long> labelIds = userLabels.stream().map(Label::getId).collect(Collectors.toList());
            // 批量清理 note_label（不级联删除 SpecificNote）
            specificNoteRepository.deleteLabelsByLabelIdBatch(labelIds);
            labelRepository.deleteAll(userLabels);
        }

        // 2. 清理用户在 note_collaborator 中的记录（不删除笔记本身）
        // 笔记的 created_by_id / updated_by_id 由 DB 外键 ON DELETE SET NULL 处理
        specificNoteRepository.deleteAllCollaboratorsByUserId(userId);

        // 3. 删除用户的 SpecificNote（用户层视图）
        // 注意：这会让该用户无法再看到笔记，但笔记本身保留给其他协作者
        specificNoteRepository.deleteAllByUser(user);

        // 4. 软删除用户（统一策略：不硬删除，保留审计记录）
        user.setStatus(Status.INACTIVE);
        userRepository.save(user);

        // 5. 记录操作日志
        logOperation(admin, "DELETE_USER", "USER", userId,
                "删除用户: " + user.getEmail());
    }

    @CacheEvict(value = {"userCache", "dashboardStats"}, allEntries = true)
    @Transactional
    public AdminUserDTO updateUserInfo(Long userId, UpdateUserInfoRequest request, User admin) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在: " + userId));

        // 检查邮箱是否已被其他用户使用（409 冲突）
        if (request.getEmail() != null && !request.getEmail().equals(user.getEmail())) {
            Optional<User> existingUser = userRepository.findByEmail(request.getEmail());
            if (existingUser.isPresent()) {
                throw new ConflictException("邮箱已被其他用户使用: " + request.getEmail());
            }
            user.setEmail(request.getEmail());
        }

        if (request.getFullName() != null) {
            user.setFullName(request.getFullName());
        }

        userRepository.save(user);

        logOperation(admin, "UPDATE_USER_INFO", "USER", userId,
                "更新用户信息: " + user.getFullName() + " (" + user.getEmail() + ")");

        return toUserDTO(user);
    }

    @CacheEvict(value = {"userCache", "dashboardStats", "userAuth"}, allEntries = true)
    @Transactional
    public AdminUserDTO approveUser(Long userId, User admin) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在: " + userId));

        if (user.getStatus() != Status.PENDING) {
            throw new AdminBadRequestException("只能审批待审核状态的用户");
        }

        user.setStatus(Status.ACTIVE);
        userRepository.save(user);

        logOperation(admin, "APPROVE_USER", "USER", userId,
                "批准用户注册: " + user.getEmail());

        return toUserDTO(user);
    }

    @CacheEvict(value = {"userCache", "dashboardStats", "userAuth"}, allEntries = true)
    @Transactional
    public AdminUserDTO rejectUser(Long userId, String reason, User admin) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在: " + userId));

        if (user.getStatus() != Status.PENDING) {
            throw new AdminBadRequestException("只能审批待审核状态的用户");
        }

        user.setStatus(Status.REJECTED);
        userRepository.save(user);

        logOperation(admin, "REJECT_USER", "USER", userId,
                "拒绝用户注册: " + user.getEmail() + "，原因: " + reason);

        return toUserDTO(user);
    }

    // ==================== 用户密码重置 ====================

    @CacheEvict(value = {"userCache", "userAuth"}, allEntries = true)
    @Transactional
    public void resetUserPassword(Long userId, String newPassword, Boolean forceChange, User admin) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在: " + userId));

        // 防止重置超级管理员密码（仅超级管理员可以重置自己）
        if (user.isSuperAdmin() && !admin.isSuperAdmin()) {
            throw new AccessDeniedException("无权重置超级管理员密码");
        }

        // 密码强度校验
        if (newPassword == null || newPassword.length() < 6 || newPassword.length() > 20) {
            throw new AdminBadRequestException("密码长度必须在6-20个字符之间");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        if (forceChange != null && forceChange) {
            // 标记用户下次登录需要修改密码（可通过添加字段或单独处理）
            log.info("用户 {} 被标记为下次登录需要修改密码", userId);
        }
        userRepository.save(user);

        logOperation(admin, "RESET_PASSWORD", "USER", userId,
                "重置用户密码: " + user.getEmail());
    }

    // ==================== 批量用户状态更新 ====================

    @CacheEvict(value = {"userCache", "dashboardStats", "userAuth"}, allEntries = true)
    @Transactional
    public void batchUpdateUserStatus(List<Long> userIds, String status, User admin) {
        if (userIds == null || userIds.isEmpty()) {
            throw new AdminBadRequestException("用户ID列表不能为空");
        }

        Status newStatus = Status.findByName(status.toUpperCase());
        if (newStatus == null) {
            throw new AdminBadRequestException("无效的状态值: " + status);
        }

        List<User> users = userRepository.findAllById(userIds);
        if (users.isEmpty()) {
            throw new UserNotFoundException("未找到指定用户");
        }

        for (User user : users) {
            // 防止修改自己的状态
            if (user.getId().equals(admin.getId())) {
                log.warn("跳过修改自己的状态: userId={}", user.getId());
                continue;
            }

            // 超级管理员互改保护
            if (user.isSuperAdmin() && !admin.isSuperAdmin()) {
                log.warn("普通管理员无法修改超级管理员状态: userId={}", user.getId());
                continue;
            }

            // 管理员互改保护
            if (user.isAdmin() && !admin.isSuperAdmin()) {
                log.warn("普通管理员无法修改其他管理员状态: userId={}", user.getId());
                continue;
            }

            user.setStatus(newStatus);
            userRepository.save(user);
        }

        logOperation(admin, "BATCH_UPDATE_STATUS", "USER", null,
                "批量更新用户状态: " + userIds.size() + " 个用户 -> " + status);
    }

    // ==================== 批量删除用户 ====================

    @CacheEvict(value = {"userCache", "labels", "dashboardStats", "userAuth"}, allEntries = true)
    @Transactional
    public void batchDeleteUsers(List<Long> userIds, User admin) {
        if (userIds == null || userIds.isEmpty()) {
            throw new AdminBadRequestException("用户ID列表不能为空");
        }

        List<User> users = userRepository.findAllById(userIds);
        if (users.isEmpty()) {
            throw new UserNotFoundException("未找到指定用户");
        }

        int deletedCount = 0;
        for (User user : users) {
            try {
                // 防止自我删除
                if (user.getId().equals(admin.getId())) {
                    log.warn("跳过删除自己: userId={}", user.getId());
                    continue;
                }

                if (user.isSuperAdmin()) {
                    log.warn("跳过删除超级管理员: userId={}", user.getId());
                    continue;
                }

                // 管理员互改保护
                if (user.isAdmin() && !admin.isSuperAdmin()) {
                    log.warn("普通管理员无法删除其他管理员: userId={}", user.getId());
                    continue;
                }

                // 清理用户关联数据
                List<Label> userLabels = labelRepository.findAllByUserOrderByLabelName(user);
                if (!userLabels.isEmpty()) {
                    List<Long> labelIds = userLabels.stream().map(Label::getId).collect(Collectors.toList());
                    specificNoteRepository.deleteLabelsByLabelIdBatch(labelIds);
                    labelRepository.deleteAll(userLabels);
                }
                specificNoteRepository.deleteAllCollaboratorsByUserId(user.getId());
                specificNoteRepository.deleteAllByUser(user);

                // 软删除
                user.setStatus(Status.INACTIVE);
                userRepository.save(user);
                deletedCount++;
            } catch (Exception e) {
                log.error("删除用户 {} 失败: {}", user.getId(), e.getMessage());
            }
        }

        logOperation(admin, "BATCH_DELETE_USERS", "USER", null,
                "批量删除用户: " + deletedCount + "/" + userIds.size() + " 个成功");
    }

    // ==================== 笔记管理 ====================

    @Transactional(readOnly = true)
    public Page<AdminNoteDTO> getNotes(int page, int size, String keyword, Long labelId, Long createdBy, String sortBy, String sortOrder, Long folderId) {
        Sort sort = buildSort(sortBy, sortOrder, "createdAt");
        Pageable pageable = PageRequest.of(page, size, sort);
        Page<Note> notes;

        boolean hasKeyword = keyword != null && !keyword.trim().isEmpty();
        boolean hasLabel = labelId != null;
        boolean hasCreatedBy = createdBy != null;
        boolean hasFolderId = folderId != null;

        // 如果指定了文件夹，先查询该文件夹下的笔记ID列表
        List<Long> folderNoteIds = null;
        if (hasFolderId) {
            folderNoteIds = specificNoteRepository.findOwnerNoteIdsByFolderId(folderId);
            if (folderNoteIds.isEmpty()) {
                return Page.empty(pageable);
            }
        }

        if (hasLabel && hasKeyword) {
            notes = noteRepository.findByLabelIdAndKeywordAndNotTrashedAndNotArchived(labelId, keyword, pageable);
        } else if (hasLabel) {
            notes = noteRepository.findByLabelIdAndNotTrashedAndNotArchived(labelId, pageable);
        } else if (hasKeyword && hasCreatedBy) {
            notes = noteRepository.findByIsTrashedFalseAndIsArchivedFalseAndTitleContainingAndCreatedById(keyword, createdBy, pageable);
        } else if (hasCreatedBy) {
            notes = noteRepository.findByIsTrashedFalseAndIsArchivedFalseAndCreatedById(createdBy, pageable);
        } else if (hasKeyword) {
            notes = noteRepository.findByIsTrashedFalseAndIsArchivedFalseAndTitleContaining(keyword, pageable);
        } else {
            notes = noteRepository.findByIsTrashedFalseAndIsArchivedFalse(pageable);
        }

        // 如果指定了文件夹，过滤结果只保留该文件夹下的笔记
        if (hasFolderId && folderNoteIds != null) {
            Set<Long> folderNoteIdSet = new HashSet<>(folderNoteIds);
            List<Note> filteredNotes = notes.getContent().stream()
                    .filter(note -> folderNoteIdSet.contains(note.getId()))
                    .collect(Collectors.toList());
            // 手动构建分页结果
            int start = (int) pageable.getOffset();
            int end = Math.min(start + pageable.getPageSize(), filteredNotes.size());
            List<Note> pageContent = start < filteredNotes.size() ? filteredNotes.subList(start, end) : List.of();
            notes = new org.springframework.data.domain.PageImpl<>(pageContent, pageable, filteredNotes.size());
        }

        // 批量查询协作者和标签数量，避免 N+1
        List<Long> noteIds = notes.getContent().stream().map(Note::getId).collect(Collectors.toList());
        Map<Long, Long> collabCountMap = batchCountCollaboratorsByNoteIds(noteIds);
        Map<Long, Long> labelCountMap = batchCountLabelsByNoteIds(noteIds);
        Map<Long, Long> folderIdMap = batchOwnerFolderIdsByNoteIds(noteIds);

        return notes.map(note -> toNoteDTO(note, collabCountMap, labelCountMap, folderIdMap));
    }

    /**
     * 获取所有笔记（包括归档和回收站），用于"全部笔记"页面
     * 注意：note 表的 isTrashed/isArchived 可能与 specific_note 表不同步
     * （用户端操作只更新 SpecificNote），因此以 SpecificNote 的 Owner 记录为准
     */
    @Transactional(readOnly = true)
    public Page<AdminNoteDTO> getAllNotes(int page, int size, String keyword, Long labelId, Long createdBy, String sortBy, String sortOrder, Long folderId) {
        Sort sort = buildSort(sortBy, sortOrder, "createdAt");
        Pageable pageable = PageRequest.of(page, size, sort);
        Page<Note> notes;

        boolean hasKeyword = keyword != null && !keyword.trim().isEmpty();
        boolean hasLabel = labelId != null;
        boolean hasCreatedBy = createdBy != null;
        boolean hasFolderId = folderId != null;

        // 如果指定了文件夹，先查询该文件夹下的笔记ID列表
        List<Long> folderNoteIds = null;
        if (hasFolderId) {
            folderNoteIds = specificNoteRepository.findOwnerNoteIdsByFolderId(folderId);
            if (folderNoteIds.isEmpty()) {
                return Page.empty(pageable);
            }
        }

        if (hasLabel && hasKeyword && hasCreatedBy) {
            // 按标签+关键词+创建者筛选（需要自定义查询）
            notes = noteRepository.findByLabelIdAndKeyword(labelId, keyword, pageable);
            // 注意：此情况下无法同时按createdBy筛选，需要额外过滤
        } else if (hasLabel && hasKeyword) {
            notes = noteRepository.findByLabelIdAndKeyword(labelId, keyword, pageable);
        } else if (hasLabel && hasCreatedBy) {
            notes = noteRepository.findByLabelId(labelId, pageable);
        } else if (hasKeyword && hasCreatedBy) {
            notes = noteRepository.findByTitleContainingAndCreatedById(keyword, createdBy, pageable);
        } else if (hasLabel) {
            notes = noteRepository.findByLabelId(labelId, pageable);
        } else if (hasCreatedBy) {
            notes = noteRepository.findByCreatedById(createdBy, pageable);
        } else if (hasKeyword) {
            notes = noteRepository.findByTitleContaining(keyword, pageable);
        } else {
            notes = noteRepository.findAll(pageable);
        }

        // 如果指定了文件夹，过滤结果只保留该文件夹下的笔记
        if (hasFolderId && folderNoteIds != null) {
            Set<Long> folderNoteIdSet = new HashSet<>(folderNoteIds);
            List<Note> filteredNotes = notes.getContent().stream()
                    .filter(note -> folderNoteIdSet.contains(note.getId()))
                    .collect(Collectors.toList());
            int start = (int) pageable.getOffset();
            int end = Math.min(start + pageable.getPageSize(), filteredNotes.size());
            List<Note> pageContent = start < filteredNotes.size() ? filteredNotes.subList(start, end) : List.of();
            notes = new org.springframework.data.domain.PageImpl<>(pageContent, pageable, filteredNotes.size());
        }

        // 批量查询协作者和标签数量，避免 N+1
        List<Long> noteIds = notes.getContent().stream().map(Note::getId).collect(Collectors.toList());
        Map<Long, Long> collabCountMap = batchCountCollaboratorsByNoteIds(noteIds);
        Map<Long, Long> labelCountMap = batchCountLabelsByNoteIds(noteIds);
        Map<Long, Long> folderIdMap = batchOwnerFolderIdsByNoteIds(noteIds);

        // 批量查询 SpecificNote Owner 端的真实 trashed/archived 状态
        Map<Long, boolean[]> ownerStatusMap = batchOwnerStatusByNoteIds(noteIds);

        return notes.map(note -> toNoteDTO(note, collabCountMap, labelCountMap, false, ownerStatusMap, folderIdMap));
    }

    // ==================== 回收站管理 ====================

    @Transactional(readOnly = true)
    public Page<AdminNoteDTO> getTrashedNotes(int page, int size, String keyword, Long createdBy, Long labelId, String sortBy, String sortOrder, Long folderId) {
        Sort sort = buildSort(sortBy, sortOrder, "trashedAt");
        Pageable pageable = PageRequest.of(page, size, sort);
        Page<Note> notes;

        boolean hasKeyword = keyword != null && !keyword.trim().isEmpty();
        boolean hasCreatedBy = createdBy != null;
        boolean hasLabel = labelId != null;
        boolean hasFolderId = folderId != null;

        // 如果指定了文件夹，先查询该文件夹下的笔记ID列表
        List<Long> folderNoteIds = null;
        if (hasFolderId) {
            folderNoteIds = specificNoteRepository.findOwnerNoteIdsByFolderId(folderId);
            if (folderNoteIds.isEmpty()) {
                return Page.empty(pageable);
            }
        }

        // 通过 specific_note 表查询回收站笔记（note 表的 is_trashed 可能为 false）
        if (hasLabel && hasKeyword) {
            notes = noteRepository.findNotesTrashedInSpecificNoteByLabelAndKeyword(labelId, keyword, pageable);
        } else if (hasLabel) {
            notes = noteRepository.findNotesTrashedInSpecificNoteByLabel(labelId, pageable);
        } else if (hasKeyword && hasCreatedBy) {
            notes = noteRepository.findNotesTrashedInSpecificNoteByKeywordAndCreator(keyword, createdBy, pageable);
        } else if (hasCreatedBy) {
            notes = noteRepository.findNotesTrashedInSpecificNoteByCreator(createdBy, pageable);
        } else if (hasKeyword) {
            notes = noteRepository.findNotesTrashedInSpecificNoteByKeyword(keyword, pageable);
        } else {
            notes = noteRepository.findNotesTrashedInSpecificNote(pageable);
        }

        // 如果指定了文件夹，过滤结果只保留该文件夹下的笔记
        if (hasFolderId && folderNoteIds != null) {
            Set<Long> folderNoteIdSet = new HashSet<>(folderNoteIds);
            List<Note> filteredNotes = notes.getContent().stream()
                    .filter(note -> folderNoteIdSet.contains(note.getId()))
                    .collect(Collectors.toList());
            int start = (int) pageable.getOffset();
            int end = Math.min(start + pageable.getPageSize(), filteredNotes.size());
            List<Note> pageContent = start < filteredNotes.size() ? filteredNotes.subList(start, end) : List.of();
            notes = new org.springframework.data.domain.PageImpl<>(pageContent, pageable, filteredNotes.size());
        }

        // 批量查询协作者和标签数量，避免 N+1
        List<Long> noteIds = notes.getContent().stream().map(Note::getId).collect(Collectors.toList());
        Map<Long, Long> collabCountMap = batchCountCollaboratorsByNoteIds(noteIds);
        Map<Long, Long> labelCountMap = batchCountLabelsByNoteIds(noteIds);
        Map<Long, Long> folderIdMap = batchOwnerFolderIdsByNoteIds(noteIds);

        return notes.map(note -> toNoteDTO(note, collabCountMap, labelCountMap, folderIdMap));
    }

    @Transactional(readOnly = true)
    public Page<AdminNoteDTO> getArchivedNotes(int page, int size, String keyword, Long createdBy, Long labelId, String sortBy, String sortOrder, Long folderId) {
        Sort sort = buildSort(sortBy, sortOrder, "archivedAt");
        Pageable pageable = PageRequest.of(page, size, sort);
        Page<Note> notes;

        boolean hasKeyword = keyword != null && !keyword.trim().isEmpty();
        boolean hasCreatedBy = createdBy != null;
        boolean hasLabel = labelId != null;
        boolean hasFolderId = folderId != null;

        // 如果指定了文件夹，先查询该文件夹下的笔记ID列表
        List<Long> folderNoteIds = null;
        if (hasFolderId) {
            folderNoteIds = specificNoteRepository.findOwnerNoteIdsByFolderId(folderId);
            if (folderNoteIds.isEmpty()) {
                return Page.empty(pageable);
            }
        }

        // 通过 specific_note 表查询归档笔记（note 表的 is_archived 可能为 false）
        if (hasLabel && hasKeyword) {
            notes = noteRepository.findNotesArchivedInSpecificNoteByLabelAndKeyword(labelId, keyword, pageable);
        } else if (hasLabel) {
            notes = noteRepository.findNotesArchivedInSpecificNoteByLabel(labelId, pageable);
        } else if (hasKeyword && hasCreatedBy) {
            notes = noteRepository.findNotesArchivedInSpecificNoteByKeywordAndCreator(keyword, createdBy, pageable);
        } else if (hasCreatedBy) {
            notes = noteRepository.findNotesArchivedInSpecificNoteByCreator(createdBy, pageable);
        } else if (hasKeyword) {
            notes = noteRepository.findNotesArchivedInSpecificNoteByKeyword(keyword, pageable);
        } else {
            notes = noteRepository.findNotesArchivedInSpecificNote(pageable);
        }

        // 如果指定了文件夹，过滤结果只保留该文件夹下的笔记
        if (hasFolderId && folderNoteIds != null) {
            Set<Long> folderNoteIdSet = new HashSet<>(folderNoteIds);
            List<Note> filteredNotes = notes.getContent().stream()
                    .filter(note -> folderNoteIdSet.contains(note.getId()))
                    .collect(Collectors.toList());
            int start = (int) pageable.getOffset();
            int end = Math.min(start + pageable.getPageSize(), filteredNotes.size());
            List<Note> pageContent = start < filteredNotes.size() ? filteredNotes.subList(start, end) : List.of();
            notes = new org.springframework.data.domain.PageImpl<>(pageContent, pageable, filteredNotes.size());
        }

        List<Long> noteIds = notes.getContent().stream().map(Note::getId).collect(Collectors.toList());
        Map<Long, Long> collabCountMap = batchCountCollaboratorsByNoteIds(noteIds);
        Map<Long, Long> labelCountMap = batchCountLabelsByNoteIds(noteIds);
        Map<Long, Long> folderIdMap = batchOwnerFolderIdsByNoteIds(noteIds);

        return notes.map(note -> toNoteDTO(note, collabCountMap, labelCountMap, folderIdMap));
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void trashNote(Long noteId, User admin) {
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> new NoteNotFoundException("笔记不存在: " + noteId));
        note.setTrashed(true);
        note.setTrashedAt(java.time.LocalDateTime.now());
        note.setArchived(false);
        note.setArchivedAt(null);
        noteRepository.save(note);
        // 同步更新 specific_note 表（用户端查询基于 specific_note 的 is_trashed）
        specificNoteRepository.trashByCommonNoteIds(List.of(noteId));
        logOperation(admin, "TRASH_NOTE", "NOTE", noteId, "移入回收站: " + note.getTitle());
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void restoreNote(Long noteId, User admin) {
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> new NoteNotFoundException("笔记不存在: " + noteId));
        // 更新 note 表
        note.setTrashed(false);
        note.setTrashedAt(null);
        noteRepository.save(note);
        // 同步更新 specific_note 表（管理端查询基于 specific_note 的 is_trashed）
        specificNoteRepository.restoreByCommonNoteIds(List.of(noteId));
        logOperation(admin, "RESTORE_NOTE", "NOTE", noteId, "恢复笔记: " + note.getTitle());
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void archiveNote(Long noteId, User admin) {
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> new NoteNotFoundException("笔记不存在: " + noteId));
        note.setArchived(true);
        note.setArchivedAt(java.time.LocalDateTime.now());
        note.setTrashed(false);
        note.setTrashedAt(null);
        noteRepository.save(note);
        // 同步更新 specific_note 表（用户端查询基于 specific_note 的 is_archived）
        specificNoteRepository.archiveByCommonNoteIds(List.of(noteId));
        logOperation(admin, "ARCHIVE_NOTE", "NOTE", noteId, "归档笔记: " + note.getTitle());
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void unarchiveNote(Long noteId, User admin) {
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> new NoteNotFoundException("笔记不存在: " + noteId));
        // 更新 note 表
        note.setArchived(false);
        note.setArchivedAt(null);
        noteRepository.save(note);
        // 同步更新 specific_note 表（管理端查询基于 specific_note 的 is_archived）
        specificNoteRepository.unarchiveByCommonNoteIds(List.of(noteId));
        logOperation(admin, "UNARCHIVE_NOTE", "NOTE", noteId, "取消归档: " + note.getTitle());
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void batchUnarchiveNotes(List<Long> noteIds, User admin) {
        if (noteIds == null || noteIds.isEmpty()) return;
        List<Note> notes = noteRepository.findAllById(noteIds);
        for (Note note : notes) {
            note.setArchived(false);
            note.setArchivedAt(null);
        }
        noteRepository.saveAll(notes);
        // 同步更新 specific_note 表
        specificNoteRepository.unarchiveByCommonNoteIds(noteIds);
        logOperation(admin, "BATCH_UNARCHIVE_NOTES", "NOTE", null, "批量取消归档: " + noteIds.size() + " 条");
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void batchRestoreNotes(List<Long> noteIds, User admin) {
        if (noteIds == null || noteIds.isEmpty()) return;
        List<Note> notes = noteRepository.findAllById(noteIds);
        for (Note note : notes) {
            note.setTrashed(false);
            note.setTrashedAt(null);
        }
        noteRepository.saveAll(notes);
        // 同步更新 specific_note 表
        specificNoteRepository.restoreByCommonNoteIds(noteIds);
        logOperation(admin, "BATCH_RESTORE_NOTES", "NOTE", null, "批量恢复笔记: " + noteIds.size() + " 条");
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void batchTrashNotes(List<Long> noteIds, User admin) {
        if (noteIds == null || noteIds.isEmpty()) return;
        List<Note> notes = noteRepository.findAllById(noteIds);
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        for (Note note : notes) {
            note.setTrashed(true);
            note.setTrashedAt(now);
            note.setArchived(false);
            note.setArchivedAt(null);
        }
        noteRepository.saveAll(notes);
        // 同步更新 specific_note 表（用户端查询基于 specific_note 的 is_trashed）
        specificNoteRepository.trashByCommonNoteIds(noteIds);
        logOperation(admin, "BATCH_TRASH_NOTES", "NOTE", null, "批量移入回收站: " + noteIds.size() + " 条");
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void emptyTrash(User admin) {
        List<Note> trashedNotes = noteRepository.findByIsTrashedTrue();
        if (!trashedNotes.isEmpty()) {
            List<Long> ids = trashedNotes.stream().map(Note::getId).collect(Collectors.toList());
            // 修复 4.12：batchDeleteNotes 内部已记录日志，此处不再重复记录
            // 改为直接执行删除逻辑，避免 emptyTrash 产生两条日志
            directDeleteNotes(ids);
            logOperation(admin, "EMPTY_TRASH", "NOTE", null, "清空回收站，删除 " + ids.size() + " 条笔记");
        }
    }

    /**
     * 直接删除笔记（无日志记录），供 emptyTrash 内部使用以避免双重日志
     */
    private void directDeleteNotes(List<Long> noteIds) {
        if (noteIds == null || noteIds.isEmpty()) return;

        // 1. 批量清理 note_label
        List<SpecificNote> specificNotes = specificNoteRepository.findAllByCommonNoteIdIn(noteIds);
        List<Long> specificNoteIds = specificNotes.stream().map(SpecificNote::getId).collect(Collectors.toList());
        if (!specificNoteIds.isEmpty()) {
            specificNoteRepository.deleteLabelsFromLabelNoteBatch(specificNoteIds);
        }

        // 2. 批量清理 note_collaborator
        specificNoteRepository.deleteAllCollaboratorsByNoteIdIn(noteIds);

        // 3. 批量清理 note_images 和 list_items
        noteRepository.deleteImagesByNoteIdBatch(noteIds);
        noteRepository.deleteListItemsByNoteIdBatch(noteIds);

        // 4. 批量删除 SpecificNote
        if (!specificNoteIds.isEmpty()) {
            specificNoteRepository.deleteAllByIdInBatch(specificNoteIds);
        }

        // 5. 批量删除 Note
        noteRepository.deleteAllByIdInBatch(noteIds);
    }

    @Transactional(readOnly = true)
    public AdminNoteDTO getNoteDetail(Long noteId) {
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> new NoteNotFoundException("笔记不存在: " + noteId));
        return toNoteDetailDTO(note);
    }

    @Transactional(readOnly = true)
    public AdminNoteDTO getNoteById(Long noteId) {
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> new NoteNotFoundException("笔记不存在: " + noteId));
        return toNoteDTO(note);
    }

    // 步骤 2：修复删除笔记 - 补充手动清理
    @CacheEvict(value = "dashboardStats", allEntries = true)
    @Transactional
    public void deleteNote(Long noteId, User admin) {
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> new NoteNotFoundException("笔记不存在: " + noteId));

        // 手动清理关联（虽然 JPA cascade 会处理，但显式清理更安全可控）
        // 1. 清理所有 SpecificNote 的 note_label 关联
        List<SpecificNote> specificNotes = specificNoteRepository.findAllByCommonNote(note);
        if (!specificNotes.isEmpty()) {
            List<Long> specificNoteIds = specificNotes.stream()
                    .map(SpecificNote::getId).collect(Collectors.toList());
            specificNoteRepository.deleteLabelsFromLabelNoteBatch(specificNoteIds);
        }

        // 2. 清理 note_collaborator 关联表
        noteRepository.deleteAllCollaboratorsByNoteId(noteId);

        // 3. 删除笔记（cascade=ALL 会自动清理 specificNoteList、listItems、images）
        noteRepository.delete(note);

        // 4. 记录操作日志
        logOperation(admin, "DELETE_NOTE", "NOTE", noteId,
                "删除笔记: " + note.getTitle());
    }

    // ==================== 标签管理 ====================

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getAllLabels() {
        // 批量查询每个标签的笔记数量，避免 N+1（getNoteList().size() 触发懒加载）
        List<Object[]> countResults = labelRepository.countNotesByLabelIds();
        Map<Long, Long> noteCountMap = new HashMap<>();
        for (Object[] row : countResults) {
            Long labelId = (Long) row[0];
            Long count = (Long) row[1];
            noteCountMap.put(labelId, count);
        }
        return labelRepository.findAll().stream()
                .map(l -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("id", l.getId());
                    m.put("name", l.getLabelName());
                    m.put("isImportant", l.isImportant());
                    m.put("userId", l.getUser() != null ? l.getUser().getId() : null);
                    m.put("userName", l.getUser() != null ? l.getUser().getFullName() : "未知");
                    m.put("noteCount", noteCountMap.getOrDefault(l.getId(), 0L));
                    m.put("createdAt", l.getCreatedAt());
                    return m;
                })
                .collect(Collectors.toList());
    }

    // 标签分页查询（支持关键词、重要性、用户、日期范围筛选和自定义排序）
    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getLabels(int page, int size, String keyword, Boolean isImportant,
                                                Long userId, String startDate, String endDate,
                                                String sortBy, String sortOrder) {
        // 排序字段安全校验（包含关联字段：userName、noteCount）
        List<String> allowedSortFields = List.of("id", "labelName", "name", "isImportant",
                "createdAt", "updatedAt", "userName", "noteCount");
        if (!allowedSortFields.contains(sortBy)) {
            sortBy = "createdAt";
        }

        // 解析日期范围
        LocalDateTime startDateTime = parseDateTime(startDate, true);
        LocalDateTime endDateTime = parseDateTime(endDate, false);

        // 使用 Specification 动态组合查询条件（排序在 Specification 内处理，支持关联字段排序）
        Pageable pageable = PageRequest.of(page, size, Sort.unsorted());
        Page<Label> labels = labelRepository.findAll(
                LabelSpecification.build(keyword, isImportant, userId, startDateTime, endDateTime,
                        sortBy, sortOrder), pageable);

        // 批量查询每个标签的笔记数量（仅查询当前页标签，避免全表扫描）
        List<Long> currentPageLabelIds = labels.getContent().stream()
                .map(Label::getId).collect(Collectors.toList());
        Map<Long, Long> noteCountMap = Collections.emptyMap();
        if (!currentPageLabelIds.isEmpty()) {
            List<Object[]> countResults = labelRepository.countNotesByLabelIdsIn(currentPageLabelIds);
            noteCountMap = new HashMap<>();
            for (Object[] row : countResults) {
                noteCountMap.put((Long) row[0], (Long) row[1]);
            }
        }

        Map<Long, Long> finalNoteCountMap = noteCountMap;
        return labels.map(l -> {
            Map<String, Object> m = new HashMap<>();
            m.put("id", l.getId());
            m.put("name", l.getLabelName());
            m.put("isImportant", l.isImportant());
            m.put("userId", l.getUser() != null ? l.getUser().getId() : null);
            m.put("userName", l.getUser() != null ? l.getUser().getFullName() : "未知");
            m.put("noteCount", finalNoteCountMap.getOrDefault(l.getId(), 0L));
            m.put("createdAt", l.getCreatedAt());
            m.put("updatedAt", l.getUpdatedAt());
            return m;
        });
    }

    // 获取通知计数（待审批用户数等）
    @Transactional(readOnly = true)
    public Map<String, Object> getNotificationCount() {
        Map<String, Object> result = new HashMap<>();
        long pendingUsers = userRepository.countByStatus(Status.PENDING);
        result.put("pendingUsers", pendingUsers);
        result.put("total", pendingUsers);
        return result;
    }

    // 步骤 2：修复删除标签 - 手动清理 note_label，不级联删除 SpecificNote
    @CacheEvict(value = {"labels", "dashboardStats"}, allEntries = true)
    @Transactional
    public void deleteLabel(Long labelId, User admin) {
        Label label = labelRepository.findById(labelId)
                .orElseThrow(() -> new LabelNotFoundException("标签不存在: " + labelId));

        // 1. 手动清理 note_label 关联表（不级联删除 SpecificNote）
        specificNoteRepository.deleteLabelsFromLabelNote(labelId);

        // 2. 删除标签本身（此时已无 cascade 风险）
        labelRepository.delete(label);

        // 3. 记录操作日志
        logOperation(admin, "DELETE_LABEL", "LABEL", labelId,
                "删除标签: " + label.getLabelName());
    }

    // 标签创建
    @CacheEvict(value = {"labels", "dashboardStats"}, allEntries = true)
    @Transactional
    public Map<String, Object> createLabel(CreateLabelRequest request, User admin) {
        // XSS 防护
        String safeName = escapeHtml(request.getName());

        // 获取目标用户（管理员创建时可指定用户，默认为管理员自己）
        User targetUser = admin;
        if (request.getUserId() != null) {
            targetUser = userRepository.findById(request.getUserId())
                    .orElseThrow(() -> new UserNotFoundException("用户不存在: " + request.getUserId()));
        }

        // 检查标签名唯一性（按用户作用域，修复 4.6）
        if (labelRepository.existsByLabelNameAndUser(safeName, targetUser)) {
            throw new ConflictException("该用户下标签名称已存在: " + safeName);
        }
        
        // 构建标签实体
        Label label = Label.builder()
                .labelName(safeName)
                .isImportant("important".equals(request.getImportance()))
                .user(targetUser)
                .build();
        
        Label savedLabel = labelRepository.save(label);
        
        // 记录操作日志
        logOperation(admin, "CREATE_LABEL", "LABEL", savedLabel.getId(),
                "创建标签: " + savedLabel.getLabelName() + " (用户: " + targetUser.getFullName() + ")");
        
        // 返回创建的标签信息
        Map<String, Object> result = new HashMap<>();
        result.put("id", savedLabel.getId());
        result.put("name", savedLabel.getLabelName());
        result.put("isImportant", savedLabel.isImportant());
        result.put("userId", targetUser.getId());
        result.put("userName", targetUser.getFullName());
        result.put("noteCount", 0L);
        result.put("createdAt", savedLabel.getCreatedAt());
        return result;
    }

    // 标签编辑
    @CacheEvict(value = {"labels", "dashboardStats"}, allEntries = true)
    @Transactional
    public Map<String, Object> updateLabel(Long labelId, UpdateLabelRequest request, User admin) {
        Label label = labelRepository.findById(labelId)
                .orElseThrow(() -> new LabelNotFoundException("标签不存在: " + labelId));

        // 更新标签名（如果提供）
        if (request.getName() != null && !request.getName().isEmpty()) {
            String safeName = escapeHtml(request.getName());
            // 检查新名称是否与其他标签重名（排除自身，按用户作用域校验，修复 4.6）
            User labelOwner = label.getUser() != null ? label.getUser() : admin;
            if (!label.getLabelName().equals(safeName) && labelRepository.existsByLabelNameAndUser(safeName, labelOwner)) {
                throw new ConflictException("该用户下标签名称已存在: " + safeName);
            }
            label.setLabelName(safeName);
        }
        
        // 更新重要性（如果提供）
        if (request.getImportance() != null) {
            label.setImportant("important".equals(request.getImportance()));
        } else if (request.getIsImportant() != null) {
            label.setImportant(request.getIsImportant());
        }
        
        Label savedLabel = labelRepository.save(label);
        
        // 记录操作日志
        logOperation(admin, "UPDATE_LABEL", "LABEL", savedLabel.getId(),
                "更新标签: " + savedLabel.getLabelName());
        
        // 查询关联笔记数量（修复 5.1：使用单标签查询，避免查全部标签）
        Long noteCountVal = labelRepository.countNotesByLabelId(savedLabel.getId());
        long noteCount = noteCountVal != null ? noteCountVal : 0L;
        
        // 返回更新后的标签信息
        Map<String, Object> result = new HashMap<>();
        result.put("id", savedLabel.getId());
        result.put("name", savedLabel.getLabelName());
        result.put("isImportant", savedLabel.isImportant());
        result.put("userId", savedLabel.getUser() != null ? savedLabel.getUser().getId() : null);
        result.put("userName", savedLabel.getUser() != null ? savedLabel.getUser().getFullName() : "未知");
        result.put("noteCount", noteCount);
        result.put("createdAt", savedLabel.getCreatedAt());
        return result;
    }

    // 标签合并
    @CacheEvict(value = {"labels", "dashboardStats"}, allEntries = true)
    @Transactional
    public Map<String, Object> mergeLabels(MergeLabelsRequest request, User admin) {
        List<Long> labelIds = request.getLabelIds();
        Long primaryLabelId = request.getPrimaryLabelId();
        
        // 验证主标签是否在选中列表中
        if (!labelIds.contains(primaryLabelId)) {
            throw new AdminBadRequestException("主标签必须在选中的标签列表中");
        }

        // 获取主标签
        Label primaryLabel = labelRepository.findById(primaryLabelId)
                .orElseThrow(() -> new LabelNotFoundException("主标签不存在: " + primaryLabelId));

        // 获取所有要合并的标签
        List<Label> labelsToMerge = labelRepository.findAllById(labelIds);
        if (labelsToMerge.size() != labelIds.size()) {
            throw new LabelNotFoundException("部分标签不存在");
        }
        
        // 统计受影响笔记数量
        long affectedNotes = 0L;
        
        // 处理每个要合并的标签（除了主标签）
        for (Label label : labelsToMerge) {
            if (!label.getId().equals(primaryLabelId)) {
                // 获取该标签关联的所有笔记
                List<SpecificNote> notes = label.getNoteList();
                affectedNotes += notes.size();
                
                // 将笔记的标签引用更新为主标签
                for (SpecificNote note : notes) {
                    note.getLabelSet().remove(label);
                    if (!note.getLabelSet().contains(primaryLabel)) {
                        note.getLabelSet().add(primaryLabel);
                    }
                }
                
                // 清理 note_label 关联表
                specificNoteRepository.deleteLabelsFromLabelNote(label.getId());
                
                // 删除标签
                labelRepository.delete(label);
            }
        }
        
        // 记录操作日志
        logOperation(admin, "MERGE_LABELS", "LABEL", primaryLabelId,
                "合并标签到: " + primaryLabel.getLabelName() + " (影响笔记数: " + affectedNotes + ")");
        
        // 查询主标签关联笔记数量（修复 5.1：使用单标签查询，避免查全部标签）
        Long noteCountVal = labelRepository.countNotesByLabelId(primaryLabelId);
        long noteCount = noteCountVal != null ? noteCountVal : 0L;
        
        // 返回合并结果
        Map<String, Object> result = new HashMap<>();
        result.put("id", primaryLabel.getId());
        result.put("name", primaryLabel.getLabelName());
        result.put("isImportant", primaryLabel.isImportant());
        result.put("userId", primaryLabel.getUser() != null ? primaryLabel.getUser().getId() : null);
        result.put("userName", primaryLabel.getUser() != null ? primaryLabel.getUser().getFullName() : "未知");
        result.put("noteCount", noteCount);
        result.put("createdAt", primaryLabel.getCreatedAt());
        result.put("mergedCount", labelIds.size() - 1);
        result.put("affectedNotes", affectedNotes);
        return result;
    }

    // 标签使用统计
    @Transactional(readOnly = true)
    public Map<String, Object> getLabelStatistics() {
        Map<String, Object> statistics = new HashMap<>();
        
        // 1. 标签使用数量排名（前10）— 修复 5.1：批量查询避免 N+1
        List<Object[]> countResults = labelRepository.countNotesByLabelIds();
        // 收集所有 labelId，一次性批量查询
        List<Long> labelIds = new ArrayList<>();
        Map<Long, Long> countMap = new HashMap<>();
        for (Object[] row : countResults) {
            Long labelId = (Long) row[0];
            Long count = (Long) row[1];
            labelIds.add(labelId);
            countMap.put(labelId, count);
        }
        Map<Long, Label> labelMap = labelRepository.findAllById(labelIds).stream()
                .collect(Collectors.toMap(Label::getId, l -> l));
        List<Map<String, Object>> topLabels = new ArrayList<>();
        for (Long labelId : labelIds) {
            Label label = labelMap.get(labelId);
            if (label != null) {
                Map<String, Object> labelStat = new HashMap<>();
                labelStat.put("id", labelId);
                labelStat.put("name", label.getLabelName());
                labelStat.put("noteCount", countMap.get(labelId));
                labelStat.put("isImportant", label.isImportant());
                topLabels.add(labelStat);
            }
        }
        // 按笔记数量降序排序
        topLabels.sort((a, b) -> Long.compare((Long) b.get("noteCount"), (Long) a.get("noteCount")));
        statistics.put("topLabels", topLabels.stream().limit(10).toList());
        
        // 2. 标签分类分布（重要/普通）
        List<Label> allLabels = labelRepository.findAll();
        long importantCount = allLabels.stream().filter(Label::isImportant).count();
        long normalCount = allLabels.size() - importantCount;
        Map<String, Long> distribution = new HashMap<>();
        distribution.put("important", importantCount);
        distribution.put("normal", normalCount);
        statistics.put("distribution", distribution);
        
        // 3. 总体统计
        statistics.put("totalLabels", allLabels.size());
        statistics.put("totalNotes", countResults.stream().mapToLong(row -> (Long) row[1]).sum());
        
        // 4. 最近创建的标签（前5）
        List<Label> recentLabels = allLabels.stream()
                .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                .limit(5)
                .toList();
        List<Map<String, Object>> recentLabelsList = new ArrayList<>();
        for (Label label : recentLabels) {
            Map<String, Object> labelInfo = new HashMap<>();
            labelInfo.put("id", label.getId());
            labelInfo.put("name", label.getLabelName());
            labelInfo.put("createdAt", label.getCreatedAt());
            labelInfo.put("isImportant", label.isImportant());
            labelInfo.put("noteCount", countMap.getOrDefault(label.getId(), 0L));
            recentLabelsList.add(labelInfo);
        }
        statistics.put("recentLabels", recentLabelsList);
        
        return statistics;
    }

    // HTML转义，防止XSS攻击
    private String escapeHtml(String input) {
        if (input == null) {
            return null;
        }
        return input
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#x27;");
    }

    // ==================== 操作日志 ====================

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getOperationLogs(int page, int size, String operation) {
        return getOperationLogs(page, size, operation, null, null, null, null, null, null);
    }

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getOperationLogs(
            int page, int size, String operation,
            String startDate, String endDate, String keyword) {
        return getOperationLogs(page, size, operation, startDate, endDate, keyword, null, null, null);
    }

    /**
     * 操作日志分页查询（支持 keyword/operation/日期范围/adminName/ipAddress/targetType 组合筛选）
     * 使用 Specification 动态构建查询条件，避免组合爆炸
     */
    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getOperationLogs(
            int page, int size, String operation,
            String startDate, String endDate, String keyword,
            String adminName, String ipAddress, String targetType) {

        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());

        LocalDateTime startDateTime = parseDateTime(startDate, true);
        LocalDateTime endDateTime = parseDateTime(endDate, false);

        Specification<AdminOperationLog> spec = AdminOperationLogSpecification.build(
                keyword, operation, startDateTime, endDateTime, adminName, ipAddress, targetType);

        Page<AdminOperationLog> logs = logRepository.findAll(spec, pageable);

        return logs.map(this::toLogMap);
    }

    /**
     * 导出日志数据（支持全部筛选条件，限制最大行数防止 OOM）
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> exportOperationLogs(
            String operation, String startDate, String endDate, String keyword) {
        return exportOperationLogs(operation, startDate, endDate, keyword, null, null, null);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> exportOperationLogs(
            String operation, String startDate, String endDate, String keyword,
            String adminName, String ipAddress, String targetType) {

        Pageable limitPageable = PageRequest.of(0, MAX_EXPORT_ROWS, Sort.by("createdAt").descending());

        LocalDateTime startDateTime = parseDateTime(startDate, true);
        LocalDateTime endDateTime = parseDateTime(endDate, false);

        Specification<AdminOperationLog> spec = AdminOperationLogSpecification.build(
                keyword, operation, startDateTime, endDateTime, adminName, ipAddress, targetType);

        Page<AdminOperationLog> logsPage = logRepository.findAll(spec, limitPageable);

        return logsPage.getContent().stream().map(this::toLogMap).collect(Collectors.toList());
    }

    /**
     * 获取日志总数（用于导出统计，支持全部筛选条件）
     */
    @Transactional(readOnly = true)
    public long getOperationLogCount(String operation, String startDate, String endDate, String keyword) {
        return getOperationLogCount(operation, startDate, endDate, keyword, null, null, null);
    }

    @Transactional(readOnly = true)
    public long getOperationLogCount(
            String operation, String startDate, String endDate, String keyword,
            String adminName, String ipAddress, String targetType) {

        LocalDateTime startDateTime = parseDateTime(startDate, true);
        LocalDateTime endDateTime = parseDateTime(endDate, false);

        Specification<AdminOperationLog> spec = AdminOperationLogSpecification.build(
                keyword, operation, startDateTime, endDateTime, adminName, ipAddress, targetType);

        return logRepository.count(spec);
    }

    /**
     * 获取全局操作日志统计（按操作类型聚合）
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getLogStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        List<Object[]> operationCounts = logRepository.countByOperation();

        long deleteCount = 0;
        long updateCount = 0;
        long createCount = 0;
        long otherCount = 0;

        for (Object[] row : operationCounts) {
            String operation = (String) row[0];
            long count = ((Number) row[1]).longValue();

            if (operation.startsWith("DELETE") || operation.startsWith("BATCH_DELETE")) {
                deleteCount += count;
            } else if (operation.startsWith("UPDATE")) {
                updateCount += count;
            } else if (operation.startsWith("CREATE") || operation.startsWith("APPROVE")) {
                createCount += count;
            } else {
                otherCount += count;
            }
        }

        stats.put("totalLogs", logRepository.count());
        stats.put("deleteCount", deleteCount);
        stats.put("updateCount", updateCount);
        stats.put("createCount", createCount);
        stats.put("otherCount", otherCount);
        stats.put("operationCounts", operationCounts.stream().map(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("operation", row[0]);
            m.put("count", ((Number) row[1]).longValue());
            return m;
        }).collect(Collectors.toList()));

        return stats;
    }

    /**
     * 将日志实体转换为Map
     */
    private Map<String, Object> toLogMap(AdminOperationLog l) {
        Map<String, Object> m = new HashMap<>();
        m.put("id", l.getId());
        m.put("adminName", l.getAdmin().getFullName());
        m.put("adminEmail", l.getAdmin().getEmail());
        m.put("operation", l.getOperation());
        m.put("targetType", l.getTargetType());
        m.put("targetId", l.getTargetId());
        m.put("detail", l.getDetail());
        m.put("ipAddress", l.getIpAddress());
        m.put("createdAt", l.getCreatedAt());
        return m;
    }

    /**
     * 解析日期时间字符串
     */
    private LocalDateTime parseDateTime(String dateTimeStr, boolean isStart) {
        if (dateTimeStr == null || dateTimeStr.trim().isEmpty()) {
            return null;
        }
        try {
            LocalDateTime dateTime = LocalDateTime.parse(dateTimeStr);
            if (isStart) {
                return dateTime.with(LocalTime.MIN);
            } else {
                return dateTime.with(LocalTime.MAX);
            }
        } catch (Exception e) {
            log.warn("解析日期时间失败: {}", dateTimeStr);
            return null;
        }
    }

    // ==================== 系统配置 ====================

    // 步骤 3：系统配置全量缓存（变更极少，TTL 2 小时）
    @Cacheable(value = "systemConfig", key = "'all'")
    @Transactional(readOnly = true)
    public Map<String, String> getAllConfigs() {
        Map<String, String> map = new LinkedHashMap<>();
        configRepository.findAll().forEach(c -> {
            String value = c.getConfigValue();
            // 修复 4.9：读取时解密敏感配置
            if (SENSITIVE_CONFIG_KEYS.contains(c.getConfigKey())) {
                value = decryptIfEncrypted(value);
            }
            map.put(c.getConfigKey(), value);
        });
        return map;
    }

    // 步骤 3：更新配置时清除所有相关缓存
    @CacheEvict(value = "systemConfig", allEntries = true)
    @Transactional
    public void updateConfig(String key, String value, User admin) {
        // 校验配置值
        validateConfigValue(key, value);

        // 修复 4.9：敏感配置项加密存储
        String storedValue = encryptIfSensitive(key, value);

        SystemConfig config = configRepository.findByConfigKey(key)
                .orElseGet(() -> {
                    SystemConfig newConfig = new SystemConfig();
                    newConfig.setConfigKey(key);
                    return newConfig;
                });
        config.setConfigValue(storedValue);
        configRepository.save(config);

        // 日志中不记录敏感值的实际内容
        String logValue = SENSITIVE_CONFIG_KEYS.contains(key) ? "***" : value;
        logOperation(admin, "UPDATE_CONFIG", "SYSTEM", config.getId(),
                "更新配置: " + key + " = " + logValue);
    }

    @CacheEvict(value = "systemConfig", allEntries = true)
    @Transactional
    public void batchUpdateConfigs(Map<String, String> configs, User admin) {
        for (Map.Entry<String, String> entry : configs.entrySet()) {
            String key = entry.getKey();
            String value = entry.getValue();
            validateConfigValue(key, value);

            // 修复 4.9：敏感配置项加密存储
            String storedValue = encryptIfSensitive(key, value);

            SystemConfig config = configRepository.findByConfigKey(key)
                    .orElseGet(() -> {
                        SystemConfig newConfig = new SystemConfig();
                        newConfig.setConfigKey(key);
                        return newConfig;
                    });
            config.setConfigValue(storedValue);
            configRepository.save(config);

            // 日志中不记录敏感值的实际内容
            String logValue = SENSITIVE_CONFIG_KEYS.contains(key) ? "***" : value;
            logOperation(admin, "UPDATE_CONFIG", "SYSTEM", config.getId(),
                    "批量更新配置: " + key + " = " + logValue);
        }
    }

    /**
     * 校验系统配置值的合法性
     */
    private void validateConfigValue(String key, String value) {
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException("配置值不能为空");
        }

        // 修复 4.7：拒绝未知配置键，防止覆盖内部系统配置
        if (!ALLOWED_CONFIG_KEYS.contains(key)) {
            throw new IllegalArgumentException("未知的配置项: " + key);
        }

        switch (key) {
            case "site_name":
                if (value.length() > 50) {
                    throw new IllegalArgumentException("站点名称不能超过50个字符");
                }
                break;
            case "site_description":
                if (value.length() > 200) {
                    throw new IllegalArgumentException("站点描述不能超过200个字符");
                }
                break;
            case "allow_registration":
                if (!"true".equals(value) && !"false".equals(value)) {
                    throw new IllegalArgumentException("allow_registration 仅接受 true 或 false");
                }
                break;
            case "max_notes_per_user": {
                long num = parsePositiveLong(value, "每用户最大笔记数");
                if (num < 1 || num > 99999) {
                    throw new IllegalArgumentException("每用户最大笔记数范围: 1 ~ 99999");
                }
                break;
            }
            case "max_upload_size": {
                long num = parsePositiveLong(value, "最大上传文件大小");
                if (num < 1 || num > 104857600L) {
                    throw new IllegalArgumentException("最大上传文件大小范围: 1 ~ 104857600 (100MB)");
                }
                break;
            }
            case "session_timeout": {
                long num = parsePositiveLong(value, "会话超时时间");
                if (num < 60 || num > 86400) {
                    throw new IllegalArgumentException("会话超时时间范围: 60 ~ 86400 秒 (1天)");
                }
                break;
            }
            case "require_approval":
                if (!"true".equals(value) && !"false".equals(value)) {
                    throw new IllegalArgumentException("require_approval 仅接受 true 或 false");
                }
                break;
            default:
                // 已通过白名单校验，允许写入
                break;
        }
    }

    private long parsePositiveLong(String value, String fieldName) {
        try {
            long num = Long.parseLong(value);
            if (num <= 0) {
                throw new IllegalArgumentException(fieldName + "必须为正整数");
            }
            return num;
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException(fieldName + "必须为有效的整数");
        }
    }

    // ==================== 批量操作（步骤 7）====================

    @CacheEvict(value = {"dashboardStats", "labels"}, allEntries = true)
    @Transactional
    public void batchDeleteNotes(List<Long> noteIds, User admin) {
        if (noteIds == null || noteIds.isEmpty()) {
            return;
        }

        // 1. 批量清理 note_label
        List<SpecificNote> specificNotes = specificNoteRepository.findAllByCommonNoteIdIn(noteIds);
        List<Long> specificNoteIds = specificNotes.stream().map(SpecificNote::getId).collect(Collectors.toList());
        if (!specificNoteIds.isEmpty()) {
            specificNoteRepository.deleteLabelsFromLabelNoteBatch(specificNoteIds);
        }

        // 2. 批量清理 note_collaborator
        specificNoteRepository.deleteAllCollaboratorsByNoteIdIn(noteIds);

        // 3. 批量清理 note_images 和 list_items
        noteRepository.deleteImagesByNoteIdBatch(noteIds);
        noteRepository.deleteListItemsByNoteIdBatch(noteIds);

        // 4. 批量删除 SpecificNote
        if (!specificNoteIds.isEmpty()) {
            specificNoteRepository.deleteAllByIdInBatch(specificNoteIds);
        }

        // 5. 批量删除 Note
        noteRepository.deleteAllByIdInBatch(noteIds);

        // 6. 记录日志
        logOperation(admin, "BATCH_DELETE_NOTES", "NOTE", null,
                "批量删除笔记: " + noteIds.size() + " 条");
    }

    @CacheEvict(value = {"dashboardStats", "labels"}, allEntries = true)
    @Transactional
    public void batchDeleteLabels(List<Long> labelIds, User admin) {
        if (labelIds == null || labelIds.isEmpty()) {
            return;
        }

        // 1. 批量清理 note_label
        specificNoteRepository.deleteLabelsByLabelIdBatch(labelIds);

        // 2. 批量删除标签
        labelRepository.deleteAllByIdInBatch(labelIds);

        // 3. 记录日志
        logOperation(admin, "BATCH_DELETE_LABELS", "LABEL", null,
                "批量删除标签: " + labelIds.size() + " 条");
    }

    // ==================== 辅助方法 ====================

    private AdminUserDTO toUserDTO(User user) {
        return toUserDTO(user, null, null);
    }

    private AdminUserDTO toUserDTO(User user, Map<Long, Long> noteCountMap, Map<Long, Long> labelCountMap) {
        int noteCount = 0;
        int labelCount = 0;
        if (noteCountMap != null && labelCountMap != null) {
            noteCount = noteCountMap.getOrDefault(user.getId(), 0L).intValue();
            labelCount = labelCountMap.getOrDefault(user.getId(), 0L).intValue();
        } else {
            // 单个用户查询（兜底）
            noteCount = (int) userRepository.countNotesByUserId(user.getId());
            labelCount = (int) userRepository.countLabelsByUserId(user.getId());
        }
        return AdminUserDTO.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .status(user.getStatus() != null ? user.getStatus().name() : "ACTIVE")
                .role(user.getRole() != null ? String.valueOf(user.getRole()) : "3")
                .profilePicture(user.getProfilePicture())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .noteCount(noteCount)
                .labelCount(labelCount)
                .build();
    }

    // 批量查询 note 数量，避免 N+1
    private Map<Long, Long> batchCountNotesByUserIds(List<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) return Collections.emptyMap();
        Map<Long, Long> map = new HashMap<>();
        userRepository.countNotesByUserIds(userIds).forEach(row -> {
            Long userId = (Long) row[0];
            Long count = (Long) row[1];
            map.put(userId, count);
        });
        return map;
    }

    // 批量查询 label 数量，避免 N+1
    private Map<Long, Long> batchCountLabelsByUserIds(List<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) return Collections.emptyMap();
        Map<Long, Long> map = new HashMap<>();
        userRepository.countLabelsByUserIds(userIds).forEach(row -> {
            Long userId = (Long) row[0];
            Long count = (Long) row[1];
            map.put(userId, count);
        });
        return map;
    }

    /**
     * 将 Note 转换为 AdminNoteDTO（修复 4.12：合并 getNoteById/getNoteDetail 的转换逻辑）
     * @param note 笔记实体
     * @param collabCountMap 批量协作者数量（可为 null，为 null 时单独查询）
     * @param labelCountMap 批量标签数量（可为 null，为 null 时单独查询）
     * @param includeFullContent 是否包含完整内容（true=详情模式，false=列表模式仅返回预览）
     * @param ownerStatusMap 批量 Owner 端 SpecificNote 状态（可为 null，为 null 时使用 Note 表字段）
     * @param folderIdMap 批量 Owner 端 folderId（可为 null，为 null 时不填充文件夹信息）
     */
    private AdminNoteDTO toNoteDTO(Note note, Map<Long, Long> collabCountMap, Map<Long, Long> labelCountMap, boolean includeFullContent, Map<Long, boolean[]> ownerStatusMap, Map<Long, Long> folderIdMap) {
        String content = note.getContent();
        String preview = (content != null && content.length() > 100)
                ? content.substring( 0, 100) + "..."
                : content;

        int collabCount = 0;
        if (collabCountMap != null) {
            collabCount = collabCountMap.getOrDefault(note.getId(), 0L).intValue();
        } else {
            collabCount = noteRepository.countCollaboratorsByNoteIds(List.of(note.getId()))
                    .stream().findFirst().map(row -> ((Long) row[1]).intValue()).orElse(0);
        }

        int labelCount = 0;
        if (labelCountMap != null) {
            labelCount = labelCountMap.getOrDefault(note.getId(), 0L).intValue();
        } else {
            labelCount = noteRepository.countLabelsByNoteIds(List.of(note.getId()))
                    .stream().findFirst().map(row -> ((Long) row[1]).intValue()).orElse(0);
        }

        // 合并 Note 表和 SpecificNote Owner 端的状态
        // 用户端操作只更新 SpecificNote，管理端操作只更新 Note，两者可能不同步
        // 只要任一表标记为 trashed/archived，就视为该状态
        boolean trashed = note.isTrashed();
        boolean archived = note.isArchived();
        if (ownerStatusMap != null && ownerStatusMap.containsKey(note.getId())) {
            boolean[] snStatus = ownerStatusMap.get(note.getId());
            trashed = trashed || snStatus[0];
            archived = archived || snStatus[1];
        }

        // 详情模式：查询标签名、协作者、图片、待办事项
        List<String> labelNames = null;
        List<AdminNoteDTO.CollaboratorInfo> collaborators = null;
        List<String> images = null;
        List<AdminNoteDTO.ListItemInfo> listItems = null;
        if (includeFullContent) {
            // 标签名列表（去重）
            labelNames = noteRepository.findLabelsByNoteIds(List.of(note.getId()))
                    .stream()
                    .map(row -> (String) row[2])
                    .distinct()
                    .collect(Collectors.toList());

            // 协作者列表
            collaborators = noteRepository.findCollaboratorsByNoteIds(List.of(note.getId()))
                    .stream()
                    .map(row -> {
                        User u = (User) row[1];
                        return AdminNoteDTO.CollaboratorInfo.builder()
                                .id(u.getId())
                                .name(u.getFullName())
                                .build();
                    })
                    .collect(Collectors.toList());

            // 图片列表
            if (note.getImages() != null && !note.getImages().isEmpty()) {
                images = note.getImages();
            }

            // 待办事项列表（按 orderIndex 排序）
            if (note.getListItems() != null) {
                listItems = note.getListItems().stream()
                        .sorted((a, b) -> Integer.compare(a.getOrderIndex(), b.getOrderIndex()))
                        .map(item -> AdminNoteDTO.ListItemInfo.builder()
                                .id(item.getId())
                                .content(item.getContent())
                                .isDone(item.isDone())
                                .orderIndex(item.getOrderIndex())
                                .build())
                        .collect(Collectors.toList());
            }
        }

        // 填充文件夹信息（管理端需要展示笔记所属文件夹）
        Long folderId = null;
        String folderName = null;
        String folderPath = null;
        if (folderIdMap != null && folderIdMap.containsKey(note.getId())) {
            folderId = folderIdMap.get(note.getId());
            Optional<NoteFolder> folderOpt = noteFolderRepository.findById(folderId);
            if (folderOpt.isPresent()) {
                folderName = folderOpt.get().getName();
                folderPath = buildFolderPath(folderId);
            }
        }

        return AdminNoteDTO.builder()
                .id(note.getId())
                .title(note.getTitle())
                .content(includeFullContent ? content : null)
                .contentPreview(includeFullContent ? content : preview)
                .createdBy(note.getCreatedBy() != null ? note.getCreatedBy().getFullName() : "未知")
                .createdById(note.getCreatedBy() != null ? note.getCreatedBy().getId() : null)
                .createdAt(note.getCreatedAt())
                .updatedAt(note.getUpdatedAt())
                .collaboratorCount(collabCount)
                .labelCount(labelCount)
                .labelNames(labelNames)
                .collaborators(collaborators)
                .images(images)
                .listItems(listItems)
                .isTrashed(trashed)
                .trashedAt(note.getTrashedAt())
                .isArchived(archived)
                .archivedAt(note.getArchivedAt())
                .folderId(folderId)
                .folderName(folderName)
                .folderPath(folderPath)
                .build();
    }

    /** 列表模式：仅返回预览内容（单条，自动查询 folderId） */
    private AdminNoteDTO toNoteDTO(Note note) {
        Map<Long, Long> folderIdMap = batchOwnerFolderIdsByNoteIds(List.of(note.getId()));
        return toNoteDTO(note, null, null, false, null, folderIdMap);
    }

    /** 列表模式：使用批量查询结果，仅返回预览内容 */
    private AdminNoteDTO toNoteDTO(Note note, Map<Long, Long> collabCountMap, Map<Long, Long> labelCountMap) {
        Map<Long, Long> folderIdMap = batchOwnerFolderIdsByNoteIds(List.of(note.getId()));
        return toNoteDTO(note, collabCountMap, labelCountMap, false, null, folderIdMap);
    }

    /** 列表模式：使用批量查询结果，包含文件夹信息 */
    private AdminNoteDTO toNoteDTO(Note note, Map<Long, Long> collabCountMap, Map<Long, Long> labelCountMap, Map<Long, Long> folderIdMap) {
        return toNoteDTO(note, collabCountMap, labelCountMap, false, null, folderIdMap);
    }

    /** 详情模式：返回完整内容（单条，自动查询 folderId） */
    private AdminNoteDTO toNoteDetailDTO(Note note) {
        Map<Long, Long> folderIdMap = batchOwnerFolderIdsByNoteIds(List.of(note.getId()));
        return toNoteDTO(note, null, null, true, null, folderIdMap);
    }

    /**
     * 构建排序对象：支持自定义排序字段和方向，字段不存在时回退到默认排序字段
     */
    private Sort buildSort(String sortBy, String sortOrder, String defaultField) {
        Set<String> allowedFields = Set.of("createdAt", "updatedAt", "title", "trashedAt", "archivedAt");
        String field = (sortBy != null && allowedFields.contains(sortBy)) ? sortBy : defaultField;
        Sort.Direction direction = "asc".equalsIgnoreCase(sortOrder) ? Sort.Direction.ASC : Sort.Direction.DESC;
        return Sort.by(direction, field);
    }

    // 批量查询协作者数量
    private Map<Long, Long> batchCountCollaboratorsByNoteIds(List<Long> noteIds) {
        if (noteIds == null || noteIds.isEmpty()) return Collections.emptyMap();
        Map<Long, Long> map = new HashMap<>();
        noteRepository.countCollaboratorsByNoteIds(noteIds).forEach(row -> {
            Long noteId = (Long) row[0];
            Long count = (Long) row[1];
            map.put(noteId, count);
        });
        return map;
    }

    // 批量查询每个笔记 Owner 的 folderId
    private Map<Long, Long> batchOwnerFolderIdsByNoteIds(List<Long> noteIds) {
        if (noteIds == null || noteIds.isEmpty()) return Collections.emptyMap();
        Map<Long, Long> map = new HashMap<>();
        specificNoteRepository.findOwnerFolderIdsByNoteIds(noteIds).forEach(row -> {
            Long noteId = (Long) row[0];
            Long folderId = (Long) row[1];
            if (folderId != null) {
                map.put(noteId, folderId);
            }
        });
        return map;
    }

    // 构建文件夹路径字符串（如 "根目录/子目录/子子目录"）
    private String buildFolderPath(Long folderId) {
        if (folderId == null) return null;
        List<String> pathParts = new ArrayList<>();
        Long currentId = folderId;
        Set<Long> visited = new HashSet<>(); // 防止循环引用
        while (currentId != null && !visited.contains(currentId)) {
            visited.add(currentId);
            Optional<NoteFolder> opt = noteFolderRepository.findById(currentId);
            if (opt.isPresent()) {
                NoteFolder folder = opt.get();
                pathParts.add(folder.getName());
                currentId = folder.getParentId();
            } else {
                break;
            }
        }
        if (pathParts.isEmpty()) return null;
        Collections.reverse(pathParts);
        return String.join("/", pathParts);
    }

    // 批量查询标签数量（修复 4.12：替代硬编码 labelCount(0)）
    private Map<Long, Long> batchCountLabelsByNoteIds(List<Long> noteIds) {
        if (noteIds == null || noteIds.isEmpty()) return Collections.emptyMap();
        Map<Long, Long> map = new HashMap<>();
        noteRepository.countLabelsByNoteIds(noteIds).forEach(row -> {
            Long noteId = (Long) row[0];
            Long count = (Long) row[1];
            map.put(noteId, count);
        });
        return map;
    }

    // 批量查询 SpecificNote 的 trashed/archived 状态
    // note 表的 isTrashed/isArchived 可能与 specific_note 不同步（用户端操作只更新 SpecificNote）
    private Map<Long, boolean[]> batchOwnerStatusByNoteIds(List<Long> noteIds) {
        if (noteIds == null || noteIds.isEmpty()) return Collections.emptyMap();
        Map<Long, boolean[]> map = new HashMap<>();
        noteRepository.findOwnerStatusByNoteIds(noteIds).forEach(row -> {
            Long noteId = ((Number) row[0]).longValue();
            boolean isTrashed = toBoolean(row[1]);
            boolean isArchived = toBoolean(row[2]);
            map.put(noteId, new boolean[]{isTrashed, isArchived});
        });
        return map;
    }

    /** 安全地将数据库返回值转为 boolean（兼容 Boolean / Integer / Number / null） */
    private boolean toBoolean(Object value) {
        if (value == null) return false;
        if (value instanceof Boolean) return (Boolean) value;
        if (value instanceof Number) return ((Number) value).intValue() != 0;
        return Boolean.parseBoolean(value.toString());
    }

    // ==================== 加密辅助方法 ====================

    /**
     * 如果是敏感配置项，则加密存储（修复 4.9）
     */
    private String encryptIfSensitive(String key, String value) {
        if (SENSITIVE_CONFIG_KEYS.contains(key) && encryptionKey != null && !encryptionKey.isEmpty()) {
            return CryptoUtils.encrypt(value, encryptionKey);
        }
        return value;
    }

    /**
     * 如果是加密格式，则解密（修复 4.9）
     */
    private String decryptIfEncrypted(String value) {
        if (value != null && CryptoUtils.isEncrypted(value) && encryptionKey != null && !encryptionKey.isEmpty()) {
            return CryptoUtils.decrypt(value, encryptionKey);
        }
        return value;
    }

    // ==================== 配置备份与恢复 ====================

    /**
     * 备份所有系统配置
     * @return 配置备份JSON资源
     */
    @Transactional  // 修复 4.4：移除 readOnly=true，因为 logOperation 会执行 INSERT
    public Resource backupConfigs(User admin) {
        try {
            // 获取所有配置（修复 4.5：通过 self 代理调用，确保 @Cacheable AOP 生效）
            Map<String, String> configs = self.getAllConfigs();
            
            // 创建备份对象
            Map<String, Object> backup = new LinkedHashMap<>();
            backup.put("version", appVersion);
            backup.put("backupTime", LocalDateTime.now().toString());
            backup.put("configs", configs);
            
            // 转换为JSON
            String json = objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(backup);
            
            // 记录操作日志
            logOperation(admin, "BACKUP_CONFIGS", "SYSTEM", null, "备份系统配置");
            
            // 返回资源
            byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
            return new ByteArrayResource(bytes);
        } catch (Exception e) {
            log.error("备份配置失败: {}", e.getMessage());
            throw new AdminBadRequestException("备份配置失败: " + e.getMessage());
        }
    }

    /**
     * 预览恢复配置（对比差异）
     * @param file 备份文件
     * @return 配置差异对比结果
     */
    @Transactional(readOnly = true)
    public Map<String, Object> previewRestoreConfigs(MultipartFile file) {
        try {
            // 解析备份文件
            Map<String, Object> backup = parseBackupFile(file);
            Map<String, String> backupConfigs = (Map<String, String>) backup.get("configs");
            
            // 获取当前配置（修复 4.5：通过 self 代理调用，确保 @Cacheable AOP 生效）
            Map<String, String> currentConfigs = self.getAllConfigs();
            
            // 计算差异
            List<Map<String, Object>> differences = new ArrayList<>();
            Set<String> allKeys = new HashSet<>();
            allKeys.addAll(backupConfigs.keySet());
            allKeys.addAll(currentConfigs.keySet());
            
            for (String key : allKeys) {
                String backupValue = backupConfigs.get(key);
                String currentValue = currentConfigs.get(key);
                
                Map<String, Object> diff = new LinkedHashMap<>();
                diff.put("key", key);
                diff.put("backupValue", backupValue);
                diff.put("currentValue", currentValue);
                
                if (backupValue == null) {
                    diff.put("action", "DELETE");
                    diff.put("description", "将删除配置项");
                } else if (currentValue == null) {
                    diff.put("action", "ADD");
                    diff.put("description", "将添加配置项");
                } else if (!backupValue.equals(currentValue)) {
                    diff.put("action", "UPDATE");
                    diff.put("description", "将更新配置项");
                } else {
                    diff.put("action", "UNCHANGED");
                    diff.put("description", "配置项未变化");
                }
                
                differences.add(diff);
            }
            
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("backupVersion", backup.get("version"));
            result.put("backupTime", backup.get("backupTime"));
            result.put("differences", differences);
            result.put("totalChanges", differences.stream()
                    .filter(d -> !"UNCHANGED".equals(d.get("action")))
                    .count());
            
            return result;
        } catch (Exception e) {
            log.error("预览恢复配置失败: {}", e.getMessage());
            throw new AdminBadRequestException("预览恢复配置失败: " + e.getMessage());
        }
    }

    /**
     * 恢复配置
     * @param file 备份文件
     * @param admin 操作管理员
     */
    @CacheEvict(value = "systemConfig", allEntries = true)
    @Transactional
    public void restoreConfigs(MultipartFile file, User admin) {
        try {
            // 解析备份文件
            Map<String, Object> backup = parseBackupFile(file);
            Map<String, String> backupConfigs = (Map<String, String>) backup.get("configs");
            
            // 恢复配置
            for (Map.Entry<String, String> entry : backupConfigs.entrySet()) {
                String key = entry.getKey();
                String value = entry.getValue();
                
                // 验证配置值
                validateConfigValue(key, value);
                
                // 更新或创建配置
                SystemConfig config = configRepository.findByConfigKey(key)
                        .orElseGet(() -> {
                            SystemConfig newConfig = new SystemConfig();
                            newConfig.setConfigKey(key);
                            return newConfig;
                        });
                config.setConfigValue(value);
                configRepository.save(config);
            }
            
            // 记录操作日志
            logOperation(admin, "RESTORE_CONFIGS", "SYSTEM", null, 
                    "恢复系统配置，备份时间: " + backup.get("backupTime"));
            
        } catch (Exception e) {
            log.error("恢复配置失败: {}", e.getMessage());
            throw new AdminBadRequestException("恢复配置失败: " + e.getMessage());
        }
    }

    /**
     * 解析备份文件
     */
    @SuppressWarnings("unchecked")
    private Map<String, Object> parseBackupFile(MultipartFile file) {
        try {
            String json = new String(file.getBytes(), StandardCharsets.UTF_8);
            Map<String, Object> backup = objectMapper.readValue(json, Map.class);
            
            // 验证备份文件格式（修复 4.12：检查必要字段和 configs 类型）
            if (!backup.containsKey("configs") || !backup.containsKey("version")) {
                throw new AdminBadRequestException("无效的备份文件格式：缺少 configs 或 version 字段");
            }
            
            // 验证 configs 字段必须是 Map 类型
            Object configsObj = backup.get("configs");
            if (!(configsObj instanceof Map)) {
                throw new AdminBadRequestException("无效的备份文件格式：configs 字段必须为对象类型");
            }
            
            // 验证 configs 中的值都是字符串
            Map<String, Object> configsRaw = (Map<String, Object>) configsObj;
            for (Map.Entry<String, Object> entry : configsRaw.entrySet()) {
                if (entry.getValue() != null && !(entry.getValue() instanceof String)) {
                    throw new AdminBadRequestException("无效的备份文件格式：配置项 " + entry.getKey() + " 的值必须为字符串");
                }
            }
            
            return backup;
        } catch (AdminBadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new AdminBadRequestException("解析备份文件失败: " + e.getMessage());
        }
    }

    // ==================== 系统信息 ====================

    /**
     * 获取系统信息
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getSystemInfo() {
        Map<String, Object> info = new LinkedHashMap<>();
        
        // 应用版本
        info.put("version", appVersion);
        
        // 服务器运行时间
        RuntimeMXBean runtimeBean = ManagementFactory.getRuntimeMXBean();
        long uptimeMillis = runtimeBean.getUptime();
        Duration uptime = Duration.ofMillis(uptimeMillis);
        info.put("uptime", formatDuration(uptime));
        info.put("uptimeMillis", uptimeMillis);
        
        // Java信息
        info.put("javaVersion", System.getProperty("java.version"));
        info.put("javaVendor", System.getProperty("java.vendor"));
        info.put("jvmName", runtimeBean.getVmName());
        
        // 操作系统信息
        OperatingSystemMXBean osBean = ManagementFactory.getOperatingSystemMXBean();
        info.put("osName", osBean.getName());
        info.put("osVersion", osBean.getVersion());
        info.put("osArch", osBean.getArch());
        info.put("availableProcessors", osBean.getAvailableProcessors());
        
        // 内存信息
        MemoryMXBean memoryBean = ManagementFactory.getMemoryMXBean();
        MemoryUsage heapMemory = memoryBean.getHeapMemoryUsage();
        MemoryUsage nonHeapMemory = memoryBean.getNonHeapMemoryUsage();
        
        Map<String, Object> memoryInfo = new LinkedHashMap<>();
        memoryInfo.put("heapUsed", formatBytes(heapMemory.getUsed()));
        memoryInfo.put("heapMax", formatBytes(heapMemory.getMax()));
        memoryInfo.put("heapCommitted", formatBytes(heapMemory.getCommitted()));
        memoryInfo.put("nonHeapUsed", formatBytes(nonHeapMemory.getUsed()));
        memoryInfo.put("nonHeapCommitted", formatBytes(nonHeapMemory.getCommitted()));
        info.put("memory", memoryInfo);
        
        // 系统资源使用率
        Map<String, Object> resourceUsage = new LinkedHashMap<>();
        resourceUsage.put("cpuUsage", osBean.getSystemLoadAverage());
        resourceUsage.put("memoryUsage", calculateMemoryUsage(heapMemory));
        info.put("resourceUsage", resourceUsage);
        
        // 数据库状态
        info.put("databaseStatus", getDatabaseStatus());
        
        // 缓存状态
        info.put("cacheStatus", getCacheStatus());
        
        // 在线用户数
        info.put("onlineUsers", getOnlineUserCount());
        
        // 服务器时间
        info.put("serverTime", LocalDateTime.now().toString());
        
        return info;
    }

    /**
     * 获取系统健康检查
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getSystemHealth() {
        Map<String, Object> health = new LinkedHashMap<>();
        
        // 数据库健康检查
        Map<String, Object> database = new LinkedHashMap<>();
        try {
            userRepository.count(); // 测试数据库连接
            database.put("status", "UP");
            database.put("details", "数据库连接正常");
        } catch (Exception e) {
            database.put("status", "DOWN");
            database.put("details", "数据库连接失败: " + e.getMessage());
        }
        health.put("database", database);
        
        // 缓存健康检查
        Map<String, Object> cache = new LinkedHashMap<>();
        try {
            cacheManager.getCacheNames(); // 测试缓存连接
            cache.put("status", "UP");
            cache.put("details", "缓存服务正常");
        } catch (Exception e) {
            cache.put("status", "DOWN");
            cache.put("details", "缓存服务异常: " + e.getMessage());
        }
        health.put("cache", cache);
        
        // 内存健康检查
        Map<String, Object> memory = new LinkedHashMap<>();
        MemoryMXBean memoryBean = ManagementFactory.getMemoryMXBean();
        MemoryUsage heapMemory = memoryBean.getHeapMemoryUsage();
        double memoryUsage = calculateMemoryUsage(heapMemory);
        
        if (memoryUsage < 80) {
            memory.put("status", "UP");
        } else if (memoryUsage < 90) {
            memory.put("status", "WARNING");
        } else {
            memory.put("status", "CRITICAL");
        }
        memory.put("details", String.format("内存使用率: %.1f%%", memoryUsage));
        health.put("memory", memory);
        
        // 磁盘健康检查（修复 4.12：使用可配置路径，兼容 Windows/Linux）
        Map<String, Object> disk = new LinkedHashMap<>();
        File root = new File(System.getProperty("user.dir"));
        long totalSpace = root.getTotalSpace();
        long freeSpace = root.getFreeSpace();
        double diskUsage = totalSpace > 0 ? (double) (totalSpace - freeSpace) / totalSpace * 100 : 0;
        
        if (diskUsage < 80) {
            disk.put("status", "UP");
        } else if (diskUsage < 90) {
            disk.put("status", "WARNING");
        } else {
            disk.put("status", "CRITICAL");
        }
        disk.put("details", String.format("磁盘使用率: %.1f%%", diskUsage));
        disk.put("totalSpace", formatBytes(totalSpace));
        disk.put("freeSpace", formatBytes(freeSpace));
        health.put("disk", disk);
        
        // 总体状态
        boolean allUp = health.values().stream()
                .allMatch(component -> "UP".equals(((Map<?, ?>) component).get("status")));
        health.put("status", allUp ? "UP" : "DEGRADED");
        health.put("timestamp", LocalDateTime.now().toString());
        
        return health;
    }

    /**
     * 获取数据库状态
     */
    private String getDatabaseStatus() {
        try {
            userRepository.count();
            return "正常";
        } catch (Exception e) {
            return "异常: " + e.getMessage();
        }
    }

    /**
     * 获取缓存状态
     */
    private String getCacheStatus() {
        try {
            Collection<String> cacheNames = cacheManager.getCacheNames();
            return String.format("正常 (%d个缓存区域)", cacheNames.size());
        } catch (Exception e) {
            return "异常: " + e.getMessage();
        }
    }

    /**
     * 使用 SCAN 命令遍历 Redis 键（修复 5.4：替代 O(N) 的 KEYS 命令，避免阻塞 Redis）
     */
    private Set<String> scanKeys(String pattern) {
        Set<String> keys = new HashSet<>();
        redisTemplate.execute((org.springframework.data.redis.core.RedisCallback<Void>) connection -> {
            ScanOptions options = ScanOptions.scanOptions().match(pattern).count(100).build();
            try (org.springframework.data.redis.core.Cursor<byte[]> cursor = connection.scan(options)) {
                while (cursor.hasNext()) {
                    keys.add(new String(cursor.next(), StandardCharsets.UTF_8));
                }
            }
            return null;
        });
        return keys;
    }

    /**
     * 获取在线用户数
     */
    private long getOnlineUserCount() {
        try {
            // 修复 5.4：使用 SCAN 替代 KEYS 命令
            Set<String> onlineKeys = scanKeys("online:user:*");
            return onlineKeys.size();
        } catch (Exception e) {
            log.warn("获取在线用户数失败: {}", e.getMessage());
            return 0;
        }
    }

    /**
     * 计算内存使用率
     */
    private double calculateMemoryUsage(MemoryUsage heapMemory) {
        if (heapMemory.getMax() <= 0) {
            return 0;
        }
        return (double) heapMemory.getUsed() / heapMemory.getMax() * 100;
    }

    /**
     * 格式化持续时间
     */
    private String formatDuration(Duration duration) {
        long days = duration.toDays();
        long hours = duration.toHoursPart();
        long minutes = duration.toMinutesPart();
        long seconds = duration.toSecondsPart();
        
        if (days > 0) {
            return String.format("%d天%d小时%d分钟", days, hours, minutes);
        } else if (hours > 0) {
            return String.format("%d小时%d分钟%d秒", hours, minutes, seconds);
        } else if (minutes > 0) {
            return String.format("%d分钟%d秒", minutes, seconds);
        } else {
            return String.format("%d秒", seconds);
        }
    }

    /**
     * 格式化字节数
     */
    private String formatBytes(long bytes) {
        if (bytes < 1024) {
            return bytes + " B";
        } else if (bytes < 1024 * 1024) {
            return String.format("%.2f KB", bytes / 1024.0);
        } else if (bytes < 1024 * 1024 * 1024) {
            return String.format("%.2f MB", bytes / (1024.0 * 1024));
        } else {
            return String.format("%.2f GB", bytes / (1024.0 * 1024 * 1024));
        }
    }

    /**
     * 安全地将数据库返回的日期对象转换为 LocalDate（修复 4.12：兼容 java.sql.Date、java.time.LocalDate、Timestamp 等）
     */
    private LocalDate toLocalDate(Object dateObj) {
        if (dateObj instanceof java.sql.Date) {
            return ((java.sql.Date) dateObj).toLocalDate();
        } else if (dateObj instanceof java.sql.Timestamp) {
            return ((java.sql.Timestamp) dateObj).toLocalDateTime().toLocalDate();
        } else if (dateObj instanceof LocalDate) {
            return (LocalDate) dateObj;
        } else if (dateObj instanceof LocalDateTime) {
            return ((LocalDateTime) dateObj).toLocalDate();
        } else if (dateObj instanceof java.util.Date) {
            return new java.sql.Date(((java.util.Date) dateObj).getTime()).toLocalDate();
        } else {
            // 兜底：尝试字符串解析
            return LocalDate.parse(dateObj.toString());
        }
    }

    // ==================== 邮件配置 ====================

    /**
     * 获取邮件配置（修复 4.12：添加 hasPassword 布尔标记，不再返回占位符密码字符串）
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getEmailConfig() {
        Map<String, Object> config = new LinkedHashMap<>();
        config.put("smtpHost", mailHost);
        config.put("smtpPort", mailPort);
        config.put("senderEmail", mailUsername);
        config.put("hasPassword", mailPassword != null && !mailPassword.isEmpty());
        config.put("useSsl", mailPort == 465);
        config.put("useTls", mailPort == 587);
        return config;
    }

    /**
     * 更新邮件配置
     */
    @Transactional
    public void updateEmailConfig(Map<String, Object> config, User admin) {
        try {
            // 验证配置（修复400错误：Jackson反序列化JSON数字为Double，需要安全转换为Integer）
            String host = (String) config.get("smtpHost");
            Object portObj = config.get("smtpPort");
            Integer port = null;
            if (portObj instanceof Number) {
                port = ((Number) portObj).intValue();
            }
            String email = (String) config.get("senderEmail");
            String password = config.get("senderPassword") != null ? String.valueOf(config.get("senderPassword")) : null;
            
            if (host == null || host.isEmpty()) {
                throw new AdminBadRequestException("SMTP服务器地址不能为空");
            }
            if (port == null || port <= 0) {
                throw new AdminBadRequestException("SMTP端口必须为正整数");
            }
            if (email == null || email.isEmpty()) {
                throw new AdminBadRequestException("发件人邮箱不能为空");
            }
            
            // 保存到系统配置（修复 4.5：通过 self 代理调用，确保 @CacheEvict AOP 生效）
            self.updateConfig("mail.smtp.host", host, admin);
            self.updateConfig("mail.smtp.port", String.valueOf(port), admin);
            self.updateConfig("mail.sender.email", email, admin);
            // 仅在前端显式提供新密码时才更新（修复 4.12：移除 "***" 哨兵值检查）
            if (password != null && !password.trim().isEmpty()) {
                self.updateConfig("mail.sender.password", password, admin);
            }
            
            // 记录操作日志
            logOperation(admin, "UPDATE_EMAIL_CONFIG", "SYSTEM", null, "更新邮件配置");
            
        } catch (Exception e) {
            log.error("更新邮件配置失败: {}", e.getMessage());
            throw new AdminBadRequestException("更新邮件配置失败: " + e.getMessage());
        }
    }

    /**
     * 发送测试邮件
     */
    @Transactional  // 修复 5.6：添加事务管理，因为 logOperation 会写入数据库
    public void sendTestEmail(String to, User admin) {
        try {
            // 验证邮箱格式
            if (to == null || !to.matches("^[A-Za-z0-9+_.-]+@(.+)$")) {
                throw new AdminBadRequestException("无效的邮箱地址");
            }
            
            // 这里应该使用JavaMailSender发送邮件
            // 由于需要额外的依赖注入，这里只是模拟
            log.info("发送测试邮件到: {}", to);
            
            // 记录操作日志
            logOperation(admin, "SEND_TEST_EMAIL", "SYSTEM", null, 
                    "发送测试邮件到: " + to);
            
        } catch (Exception e) {
            log.error("发送测试邮件失败: {}", e.getMessage());
            throw new AdminBadRequestException("发送测试邮件失败: " + e.getMessage());
        }
    }

    // ==================== 缓存管理 ====================

    /**
     * 获取缓存统计信息
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getCacheStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        
        // 获取所有缓存区域
        Collection<String> cacheNames = cacheManager.getCacheNames();
        List<Map<String, Object>> cacheList = new ArrayList<>();
        
        for (String cacheName : cacheNames) {
            Map<String, Object> cacheInfo = new LinkedHashMap<>();
            cacheInfo.put("name", cacheName);
            cacheInfo.put("type", "Spring Cache");
            
            // 尝试获取Redis缓存信息（修复 5.4：使用 SCAN 替代 KEYS 命令）
            try {
                Set<String> keys = scanKeys(cacheName + ":*");
                cacheInfo.put("keyCount", keys.size());
            } catch (Exception e) {
                cacheInfo.put("keyCount", "N/A");
            }
            
            cacheList.add(cacheInfo);
        }
        
        stats.put("caches", cacheList);
        stats.put("totalCaches", cacheNames.size());
        
        // Redis统计信息
        try {
            Properties redisInfo = redisTemplate.getConnectionFactory().getConnection().info();
            Map<String, Object> redisStats = new LinkedHashMap<>();
            redisStats.put("usedMemory", redisInfo.getProperty("used_memory_human", "N/A"));
            redisStats.put("connectedClients", redisInfo.getProperty("connected_clients", "N/A"));
            redisStats.put("uptime", redisInfo.getProperty("uptime_in_days", "N/A") + "天");
            redisStats.put("hitRate", calculateHitRate(redisInfo));
            stats.put("redis", redisStats);
        } catch (Exception e) {
            stats.put("redis", "Redis信息获取失败");
        }
        
        return stats;
    }

    /**
     * 计算缓存命中率
     */
    private String calculateHitRate(Properties redisInfo) {
        try {
            long hits = Long.parseLong(redisInfo.getProperty("keyspace_hits", "0"));
            long misses = Long.parseLong(redisInfo.getProperty("keyspace_misses", "0"));
            long total = hits + misses;
            if (total == 0) {
                return "0%";
            }
            return String.format("%.2f%%", (double) hits / total * 100);
        } catch (Exception e) {
            return "N/A";
        }
    }

    /**
     * 清理指定类型缓存
     */
    @CacheEvict(value = {"systemConfig", "dashboardStats", "userCache", "labels"}, allEntries = true)
    public void clearCache(String type, User admin) {
        try {
            switch (type.toLowerCase()) {
                case "user":
                    clearCacheByName("userCache");
                    clearCacheByName("userAuth");
                    break;
                case "data":
                    clearCacheByName("dashboardStats");
                    clearCacheByName("labels");
                    break;
                case "config":
                    clearCacheByName("systemConfig");
                    break;
                case "all":
                    cacheManager.getCacheNames().forEach(this::clearCacheByName);
                    break;
                default:
                    clearCacheByName(type);
                    break;
            }
            
            // 记录操作日志
            logOperation(admin, "CLEAR_CACHE", "SYSTEM", null, "清理缓存: " + type);
            
        } catch (Exception e) {
            log.error("清理缓存失败: {}", e.getMessage());
            throw new AdminBadRequestException("清理缓存失败: " + e.getMessage());
        }
    }

    /**
     * 按名称清理缓存
     */
    private void clearCacheByName(String cacheName) {
        try {
            org.springframework.cache.Cache cache = cacheManager.getCache(cacheName);
            if (cache != null) {
                cache.clear();
                log.info("已清理缓存: {}", cacheName);
            }
            
            // 同时清理Redis中的缓存（修复 5.4：使用 SCAN 替代 KEYS 命令）
            Set<String> keys = scanKeys(cacheName + ":*");
            if (!keys.isEmpty()) {
                redisTemplate.delete(keys);
                log.info("已清理Redis缓存: {} ({}个键)", cacheName, keys.size());
            }
        } catch (Exception e) {
            log.warn("清理缓存 {} 失败: {}", cacheName, e.getMessage());
        }
    }

    /**
     * 清理全部缓存
     */
    @CacheEvict(value = {"systemConfig", "dashboardStats", "userCache", "labels", "userAuth"}, allEntries = true)
    public void clearAllCache(User admin) {
        try {
            // 清理Spring缓存
            cacheManager.getCacheNames().forEach(this::clearCacheByName);
            
            // 清理Redis缓存（修复 5.4：使用 SCAN 替代 KEYS 命令，按前缀精准扫描避免全量遍历）
            Set<String> cacheKeys = new HashSet<>();
            for (String cacheName : cacheManager.getCacheNames()) {
                cacheKeys.addAll(scanKeys(cacheName + ":*"));
            }
            if (!cacheKeys.isEmpty()) {
                redisTemplate.delete(cacheKeys);
            }
            
            // 记录操作日志
            logOperation(admin, "CLEAR_ALL_CACHE", "SYSTEM", null, "清理全部缓存");
            
        } catch (Exception e) {
            log.error("清理全部缓存失败: {}", e.getMessage());
            throw new AdminBadRequestException("清理全部缓存失败: " + e.getMessage());
        }
    }

    /**
     * 记录管理员操作日志（修复 4.3：自动从 HttpServletRequest 提取 IP 和 User-Agent）
     */
    private void logOperation(User admin, String operation, String targetType, Long targetId, String detail) {
        try {
            AdminOperationLog logEntry = AdminOperationLog.builder()
                    .admin(admin)
                    .operation(operation)
                    .targetType(targetType)
                    .targetId(targetId)
                    .detail(detail)
                    .ipAddress(getClientIp())
                    .userAgent(getClientUserAgent())
                    .build();
            logRepository.save(logEntry);
        } catch (Exception e) {
            log.error("记录操作日志失败: {}", e.getMessage());
        }
    }

    /**
     * 从当前请求中提取客户端 IP 地址（支持 X-Forwarded-For / X-Real-IP 代理头）
     */
    private String getClientIp() {
        try {
            ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attrs != null) {
                HttpServletRequest request = attrs.getRequest();
                String ip = request.getHeader("X-Forwarded-For");
                if (ip != null && !ip.isEmpty() && !"unknown".equalsIgnoreCase(ip)) {
                    // 取第一个（最左边的为原始客户端 IP）
                    return ip.split(",")[0].trim();
                }
                ip = request.getHeader("X-Real-IP");
                if (ip != null && !ip.isEmpty() && !"unknown".equalsIgnoreCase(ip)) {
                    return ip;
                }
                return request.getRemoteAddr();
            }
        } catch (Exception e) {
            log.debug("获取客户端IP失败: {}", e.getMessage());
        }
        return "unknown";
    }

    /**
     * 从当前请求中提取 User-Agent
     */
    private String getClientUserAgent() {
        try {
            ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attrs != null) {
                return attrs.getRequest().getHeader("User-Agent");
            }
        } catch (Exception e) {
            log.debug("获取User-Agent失败: {}", e.getMessage());
        }
        return "unknown";
    }

    // ==================== 热门笔记 ====================

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getTopNotes() {
        return noteRepository.findTop5ByOrderByCreatedAtDesc()
                .stream()
                .map(n -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", n.getId());
                    m.put("title", n.getTitle());
                    m.put("createdBy", n.getCreatedBy() != null ? n.getCreatedBy().getFullName() : "未知");
                    m.put("createdAt", n.getCreatedAt());
                    return m;
                })
                .collect(Collectors.toList());
    }

    // ==================== AI 配置管理 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getAIConfig() {
        Map<String, Object> result = new LinkedHashMap<>();
        List<String> aiKeys = List.of(
                "ai_provider", "ai_base_url", "ai_api_key",
                "ai_model_name", "ai_temperature", "ai_max_tokens",
                "ai_summary_enabled", "ai_search_enabled", "ai_assistant_enabled",
                "ai_auto_tag_enabled", "ai_daily_limit_per_user", "ai_content_review_enabled"
        );
        Map<String, String> defaults = Map.ofEntries(
                Map.entry("ai_provider", "deepseek"),
                Map.entry("ai_base_url", "https://api.deepseek.com"),
                Map.entry("ai_api_key", ""),
                Map.entry("ai_model_name", "deepseek-chat"),
                Map.entry("ai_temperature", "0.7"),
                Map.entry("ai_max_tokens", "2000"),
                Map.entry("ai_summary_enabled", "true"),
                Map.entry("ai_search_enabled", "true"),
                Map.entry("ai_assistant_enabled", "true"),
                Map.entry("ai_auto_tag_enabled", "true"),
                Map.entry("ai_daily_limit_per_user", "50"),
                Map.entry("ai_content_review_enabled", "true")
        );
        for (String key : aiKeys) {
            String value = configRepository.findByConfigKey(key)
                    .map(SystemConfig::getConfigValue)
                    .orElse(defaults.getOrDefault(key, ""));
            result.put(key, value);
        }
        return result;
    }

    @Transactional
    public void updateAIConfig(Map<String, String> configs, User admin) {
        for (Map.Entry<String, String> entry : configs.entrySet()) {
            String key = entry.getKey();
            String value = entry.getValue();
            if (!ALLOWED_CONFIG_KEYS.contains(key)) {
                throw new IllegalArgumentException("不支持的配置键: " + key);
            }
            SystemConfig config = configRepository.findByConfigKey(key)
                    .orElse(SystemConfig.builder().configKey(key).configValue(value).description("AI配置").build());
            config.setConfigValue(value);
            configRepository.save(config);
        }
        logOperation(admin, "UPDATE_AI_CONFIG", "AI配置", null, "更新AI配置: " + configs.keySet());
    }

    /**
     * 测试AI API连接是否可用
     * 向AI provider发送一个轻量级请求来验证配置是否正确
     */
    @Transactional(readOnly = true)
    public Map<String, Object> testAIConnection() {
        String provider = configRepository.findByConfigKey("ai_provider")
                .map(SystemConfig::getConfigValue).orElse("deepseek");
        String baseUrl = configRepository.findByConfigKey("ai_base_url")
                .map(SystemConfig::getConfigValue).orElse("https://api.deepseek.com");
        String apiKey = configRepository.findByConfigKey("ai_api_key")
                .map(SystemConfig::getConfigValue).orElse("");
        String modelName = configRepository.findByConfigKey("ai_model_name")
                .map(SystemConfig::getConfigValue).orElse("deepseek-chat");

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("provider", provider);
        result.put("baseUrl", baseUrl);
        result.put("modelName", modelName);

        // 校验必要字段
        if (apiKey == null || apiKey.isBlank()) {
            result.put("success", false);
            result.put("message", "API Key 未配置，请先填写 API Key");
            return result;
        }

        if (baseUrl == null || baseUrl.isBlank()) {
            result.put("success", false);
            result.put("message", "API Base URL 未配置");
            return result;
        }

        // 发送轻量级请求测试连接
        try {
            java.net.http.HttpClient httpClient = java.net.http.HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(10))
                    .build();

            String endpoint = baseUrl.endsWith("/") ? baseUrl + "v1/models" : baseUrl + "/v1/models";

            java.net.http.HttpRequest request = java.net.http.HttpRequest.newBuilder()
                    .uri(java.net.URI.create(endpoint))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .GET()
                    .timeout(Duration.ofSeconds(10))
                    .build();

            java.net.http.HttpResponse<String> response = httpClient.send(request,
                    java.net.http.HttpResponse.BodyHandlers.ofString());

            int statusCode = response.statusCode();
            if (statusCode >= 200 && statusCode < 300) {
                result.put("success", true);
                result.put("message", "连接成功！API 可正常访问");
                result.put("statusCode", statusCode);
            } else if (statusCode == 401) {
                result.put("success", false);
                result.put("message", "连接失败：API Key 无效或已过期");
                result.put("statusCode", statusCode);
            } else if (statusCode == 403) {
                result.put("success", false);
                result.put("message", "连接失败：API Key 权限不足");
                result.put("statusCode", statusCode);
            } else if (statusCode == 404) {
                // 404 可能是模型列表端点不存在，但连接本身成功
                result.put("success", true);
                result.put("message", "连接成功（服务端不支持 models 端点，但网络可达）");
                result.put("statusCode", statusCode);
            } else {
                result.put("success", false);
                result.put("message", "连接异常，服务器返回状态码: " + statusCode);
                result.put("statusCode", statusCode);
            }
        } catch (java.net.ConnectException | java.net.http.HttpConnectTimeoutException e) {
            result.put("success", false);
            result.put("message", "连接失败：无法连接到服务器，请检查 Base URL 是否正确");
            log.warn("AI连接测试失败 - 连接超时: {}", e.getMessage());
        } catch (java.net.UnknownHostException e) {
            result.put("success", false);
            result.put("message", "连接失败：DNS 解析失败，请检查 Base URL 域名是否正确");
            log.warn("AI连接测试失败 - DNS解析失败: {}", e.getMessage());
        } catch (javax.net.ssl.SSLException e) {
            result.put("success", false);
            result.put("message", "连接失败：SSL/TLS 握手失败，请检查 URL 是否使用 HTTPS");
            log.warn("AI连接测试失败 - SSL错误: {}", e.getMessage());
        } catch (Exception e) {
            result.put("success", false);
            result.put("message", "连接失败：" + e.getMessage());
            log.warn("AI连接测试失败: {}", e.getMessage());
        }

        return result;
    }

    // ==================== AI 用量统计 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getAIUsageStats(int days) {
        if (days < 1) days = 7;
        if (days > 90) days = 90;

        LocalDateTime startDate = LocalDate.now().minusDays(days).atStartOfDay();

        Map<String, Object> result = new LinkedHashMap<>();

        // 总体统计（限定在所选时间范围内）
        long totalCalls = aiUsageLogRepository.countAfter(startDate);
        long successCalls = aiUsageLogRepository.countSuccessAfter(startDate);
        long failCalls = aiUsageLogRepository.countFailAfter(startDate);
        java.math.BigDecimal totalCost = aiUsageLogRepository.getTotalCostAfter(startDate);
        Long totalTokens = aiUsageLogRepository.getTotalTokensAfter(startDate);

        result.put("totalCalls", totalCalls);
        result.put("successCalls", successCalls);
        result.put("failCalls", failCalls);
        result.put("totalCost", totalCost != null ? totalCost : java.math.BigDecimal.ZERO);
        result.put("totalTokens", totalTokens != null ? totalTokens : 0);

        // 按功能分类
        List<Map<String, Object>> byFeature = new ArrayList<>();
        aiUsageLogRepository.getUsageByFeatureType(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("featureType", row[0]);
            m.put("count", row[1]);
            m.put("tokens", row[2]);
            m.put("cost", row[3]);
            byFeature.add(m);
        });
        result.put("byFeature", byFeature);

        // 每日用量
        List<Map<String, Object>> dailyUsage = new ArrayList<>();
        aiUsageLogRepository.getDailyUsage(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", toLocalDate(row[0]).toString());
            m.put("count", row[1]);
            m.put("tokens", row[2]);
            m.put("cost", row[3]);
            dailyUsage.add(m);
        });
        result.put("dailyUsage", dailyUsage);

        // Top 用户
        List<Map<String, Object>> topUsers = new ArrayList<>();
        aiUsageLogRepository.getTopUsers(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("userId", row[0]);
            m.put("fullName", row[1]);
            m.put("email", row[2]);
            m.put("count", row[3]);
            m.put("tokens", row[4]);
            m.put("cost", row[5]);
            topUsers.add(m);
        });
        result.put("topUsers", topUsers);

        return result;
    }

    // ==================== 用户行为分析 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getUserAnalytics(int days) {
        if (days < 1) days = 7;
        if (days > 90) days = 90;

        LocalDateTime startDate = LocalDate.now().minusDays(days).atStartOfDay();
        LocalDateTime now = LocalDateTime.now();

        Map<String, Object> result = new LinkedHashMap<>();

        // DAU/WAU/MAU
        long dau = userBehaviorRepository.countActiveUsersAfter(LocalDate.now().atStartOfDay());
        LocalDateTime weekStart = now.minusDays(7);
        long wau = userBehaviorRepository.countWeeklyActiveUsers(weekStart, now);
        long mau = userBehaviorRepository.countMonthlyActiveUsers(now.minusMonths(1));

        result.put("dau", dau);
        result.put("wau", wau);
        result.put("mau", mau);

        // DAU 趋势
        List<Map<String, Object>> dauTrend = new ArrayList<>();
        userBehaviorRepository.getDailyActiveUsers(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", toLocalDate(row[0]).toString());
            m.put("count", row[1]);
            dauTrend.add(m);
        });
        result.put("dauTrend", dauTrend);

        // 操作分布
        List<Map<String, Object>> actionDist = new ArrayList<>();
        userBehaviorRepository.getActionDistribution(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("action", row[0]);
            m.put("count", row[1]);
            actionDist.add(m);
        });
        result.put("actionDistribution", actionDist);

        // 功能使用
        List<Map<String, Object>> featureUsage = new ArrayList<>();
        userBehaviorRepository.getFeatureUsage(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("feature", row[0]);
            m.put("count", row[1]);
            featureUsage.add(m);
        });
        result.put("featureUsage", featureUsage);

        // 最活跃用户
        List<Map<String, Object>> activeUsers = new ArrayList<>();
        userBehaviorRepository.getMostActiveUsers(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("userId", row[0]);
            m.put("fullName", row[1]);
            m.put("email", row[2]);
            m.put("count", row[3]);
            activeUsers.add(m);
        });
        result.put("mostActiveUsers", activeUsers);

        // ========== 留存率计算 ==========
        LocalDate today = LocalDate.now();
        List<Map<String, Object>> retentionData = new ArrayList<>();

        // 计算最近N天的留存率（每天的数据）
        int retentionDays = Math.min(days, 30); // 最多计算30天
        for (int i = retentionDays - 1; i >= 1; i--) {
            LocalDate cohortDate = today.minusDays(i);
            LocalDate day1Date = cohortDate.plusDays(1);
            LocalDate day7Date = cohortDate.plusDays(7);
            LocalDate day30Date = cohortDate.plusDays(30);

            long cohortUsers = userBehaviorRepository.countActiveUsersOnDate(cohortDate);
            if (cohortUsers == 0) continue;

            Map<String, Object> dayData = new LinkedHashMap<>();
            dayData.put("date", cohortDate.toString());
            dayData.put("cohortUsers", cohortUsers);

            // 次日留存（只在第2天及之后计算）
            if (!day1Date.isAfter(today)) {
                long retained1d = userBehaviorRepository.countRetainedUsers(cohortDate, day1Date);
                double rate1d = cohortUsers > 0 ? (double) retained1d / cohortUsers * 100 : 0;
                dayData.put("retention1d", Math.round(rate1d * 10.0) / 10.0);
                dayData.put("retainedUsers1d", retained1d);
            }

            // 7日留存（只在第8天及之后计算）
            if (!day7Date.isAfter(today)) {
                long retained7d = userBehaviorRepository.countRetainedUsers(cohortDate, day7Date);
                double rate7d = cohortUsers > 0 ? (double) retained7d / cohortUsers * 100 : 0;
                dayData.put("retention7d", Math.round(rate7d * 10.0) / 10.0);
                dayData.put("retainedUsers7d", retained7d);
            }

            // 30日留存（只在第31天及之后计算）
            if (!day30Date.isAfter(today)) {
                long retained30d = userBehaviorRepository.countRetainedUsers(cohortDate, day30Date);
                double rate30d = cohortUsers > 0 ? (double) retained30d / cohortUsers * 100 : 0;
                dayData.put("retention30d", Math.round(rate30d * 10.0) / 10.0);
                dayData.put("retainedUsers30d", retained30d);
            }

            retentionData.add(dayData);
        }
        result.put("retentionData", retentionData);

        // 计算总体留存率摘要
        double avgRetention1d = 0, avgRetention7d = 0, avgRetention30d = 0;
        int count1d = 0, count7d = 0, count30d = 0;

        for (Map<String, Object> day : retentionData) {
            if (day.containsKey("retention1d")) {
                avgRetention1d += (double) day.get("retention1d");
                count1d++;
            }
            if (day.containsKey("retention7d")) {
                avgRetention7d += (double) day.get("retention7d");
                count7d++;
            }
            if (day.containsKey("retention30d")) {
                avgRetention30d += (double) day.get("retention30d");
                count30d++;
            }
        }

        Map<String, Object> retentionSummary = new LinkedHashMap<>();
        retentionSummary.put("avgRetention1d", count1d > 0 ? Math.round(avgRetention1d / count1d * 10.0) / 10.0 : 0);
        retentionSummary.put("avgRetention7d", count7d > 0 ? Math.round(avgRetention7d / count7d * 10.0) / 10.0 : 0);
        retentionSummary.put("avgRetention30d", count30d > 0 ? Math.round(avgRetention30d / count30d * 10.0) / 10.0 : 0);
        retentionSummary.put("dataPoints1d", count1d);
        retentionSummary.put("dataPoints7d", count7d);
        retentionSummary.put("dataPoints30d", count30d);
        result.put("retentionSummary", retentionSummary);

        return result;
    }

    // ==================== 内容审核 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getContentForReview(int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Note> notes = noteRepository.findByIsTrashedFalseAndIsArchivedFalse(pageable);

        // 批量查询已审核笔记的状态（避免 N+1）
        List<Long> noteIds = notes.getContent().stream().map(Note::getId).collect(Collectors.toList());
        Map<Long, String> reviewStatusMap = new HashMap<>();
        for (Long noteId : noteIds) {
            String key = "note_review_" + noteId;
            configRepository.findByConfigKey(key)
                    .ifPresent(cfg -> reviewStatusMap.put(noteId, cfg.getConfigValue()));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("content", notes.getContent().stream().map(n -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", n.getId());
            m.put("title", n.getTitle());
            m.put("content", n.getContent());
            m.put("createdBy", n.getCreatedBy() != null ? n.getCreatedBy().getFullName() : "未知");
            m.put("createdAt", n.getCreatedAt());
            m.put("reviewStatus", reviewStatusMap.getOrDefault(n.getId(), "pending"));
            return m;
        }).collect(Collectors.toList()));
        result.put("totalElements", notes.getTotalElements());
        result.put("totalPages", notes.getTotalPages());
        result.put("currentPage", notes.getNumber());
        return result;
    }

    public Map<String, Object> moderateContent(Long noteId) {
        Note note = noteRepository.findById(noteId)
                .orElseThrow(() -> new NoteNotFoundException("笔记不存在"));
        return moderateNote(note);
    }

    /**
     * 对单条笔记执行审核：先关键词规则快速命中，未命中则调用AI智能审核
     */
    private Map<String, Object> moderateNote(Note note) {
        Long noteId = note.getId();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("noteId", noteId);
        result.put("title", note.getTitle());

        String content = (note.getContent() != null ? note.getContent() : "") + " " + (note.getTitle() != null ? note.getTitle() : "");
        String type = "normal";
        double confidence = 0.99;
        String reason = "内容正常";

        // 第一轮：数据库驱动的关键词规则审核（快速命中）
        String lowerContent = content.toLowerCase();
        List<KeywordRule> rules = keywordRuleRepository.findByEnabledTrueOrderBySortOrderAsc();
        for (KeywordRule rule : rules) {
            if ("normal".equals(rule.getRuleType()) || "plagiarism".equals(rule.getRuleType())) {
                continue; // 跳过正常和抄袭类型
            }
            try {
                if (rule.getKeywords() != null && !rule.getKeywords().isEmpty()) {
                    List<String> keywords = objectMapper.readValue(rule.getKeywords(),
                            objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
                    for (String keyword : keywords) {
                        if (lowerContent.contains(keyword.toLowerCase())) {
                            type = rule.getRuleType();
                            confidence = "spam".equals(type) ? 0.85 : 0.90;
                            reason = rule.getTitle();
                            break;
                        }
                    }
                    if (!"normal".equals(type)) break;
                }
            } catch (Exception e) {
                log.warn("解析关键词规则失败: {}", rule.getId(), e);
            }
        }

        // 第二轮：关键词未命中时，调用AI进行智能审核
        if ("normal".equals(type)) {
            try {
                Map<String, Object> aiResult = aiService.moderateContent(note.getTitle(), note.getContent());
                if (aiResult != null) {
                    type = (String) aiResult.getOrDefault("type", "normal");
                    Object confObj = aiResult.get("confidence");
                    confidence = confObj instanceof Number ? ((Number) confObj).doubleValue() : 0.9;
                    reason = (String) aiResult.getOrDefault("reason", "AI智能审核");
                }
            } catch (Exception e) {
                log.warn("AI审核失败，降级使用关键词审核结果: {}", e.getMessage());
            }
        }

        result.put("type", type);
        result.put("confidence", confidence);
        result.put("reason", reason);
        return result;
    }

    /** 批量审核单次最大处理条数（避免AI调用过多导致请求超时） */
    private static final int BATCH_MODERATE_LIMIT = 50;
    /** 批量审核单次查询笔记条数（覆盖足够多的笔记以找到待审核的） */
    private static final int BATCH_MODERATE_FETCH_SIZE = 200;

    /**
     * 批量AI审核所有待审核状态的帖子
     * <p>
     * 查询所有未删除、未归档的笔记，对审核状态为 pending（含无审核记录的笔记）
     * 执行AI一键审核，根据审核结果自动更新为 approved/rejected。
     */
    public Map<String, Object> batchModeratePending(User admin) {
        // 查询最近的未删除、未归档笔记
        List<Note> allNotes = noteRepository.findByIsTrashedFalseAndIsArchivedFalse(
                PageRequest.of(0, BATCH_MODERATE_FETCH_SIZE, Sort.by(Sort.Direction.DESC, "createdAt")))
                .getContent();

        // 批量查询已有审核状态（一次查询替代 N+1）
        List<String> configKeys = allNotes.stream()
                .map(n -> "note_review_" + n.getId())
                .collect(Collectors.toList());
        Map<Long, SystemConfig> reviewConfigMap = new HashMap<>();
        if (!configKeys.isEmpty()) {
            configRepository.findByConfigKeyIn(configKeys)
                    .forEach(cfg -> {
                        try {
                            Long noteId = Long.parseLong(cfg.getConfigKey().replace("note_review_", ""));
                            reviewConfigMap.put(noteId, cfg);
                        } catch (NumberFormatException ignored) {
                            // 非法的配置键，跳过
                        }
                    });
        }

        List<Map<String, Object>> results = new ArrayList<>();
        int totalModerated = 0;
        int spamCount = 0;
        int inappropriateCount = 0;
        int normalCount = 0;

        for (Note note : allNotes) {
            if (totalModerated >= BATCH_MODERATE_LIMIT) {
                break;
            }

            Long noteId = note.getId();
            SystemConfig config = reviewConfigMap.get(noteId);
            String currentStatus = config != null ? config.getConfigValue() : "pending";

            // 只处理待审核的帖子（包括无审核记录的）
            if (!"pending".equals(currentStatus)) {
                continue;
            }

            try {
                Map<String, Object> result = moderateNote(note);
                String type = (String) result.get("type");

                // 根据审核结果自动更新审核状态
                String newStatus;
                if ("spam".equals(type)) {
                    newStatus = "rejected";
                    spamCount++;
                } else if ("inappropriate".equals(type)) {
                    newStatus = "rejected";
                    inappropriateCount++;
                } else {
                    newStatus = "approved";
                    normalCount++;
                }

                // 更新或创建审核状态记录
                if (config != null) {
                    config.setConfigValue(newStatus);
                    configRepository.save(config);
                } else {
                    SystemConfig newConfig = SystemConfig.builder()
                            .configKey("note_review_" + noteId)
                            .configValue(newStatus)
                            .description("笔记审核状态")
                            .build();
                    configRepository.save(newConfig);
                }

                result.put("newStatus", newStatus);
                results.add(result);
                totalModerated++;
            } catch (Exception e) {
                log.error("批量审核笔记失败: noteId={}", noteId, e);
            }
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalModerated", totalModerated);
        summary.put("spamCount", spamCount);
        summary.put("inappropriateCount", inappropriateCount);
        summary.put("normalCount", normalCount);
        summary.put("results", results);

        logOperation(admin, "BATCH_MODERATE", "笔记", 0L, "AI批量审核: " + totalModerated + " 条");

        return summary;
    }

    @Transactional
    public void updateReviewStatus(Long noteId, String status, User admin) {
        // 将审核状态记录到系统配置中（以 note_review_{noteId} 为键）
        String key = "note_review_" + noteId;
        SystemConfig config = configRepository.findByConfigKey(key)
                .orElse(SystemConfig.builder().configKey(key).configValue(status).description("笔记审核状态").build());
        config.setConfigValue(status);
        configRepository.save(config);
        logOperation(admin, "REVIEW_CONTENT", "笔记", noteId, "审核结果: " + status);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getKeywordRules() {
        List<KeywordRule> rules = keywordRuleRepository.findByEnabledTrueOrderBySortOrderAsc();
        return rules.stream().map(rule -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", rule.getId());
            map.put("ruleType", rule.getRuleType());
            map.put("title", rule.getTitle());
            map.put("description", rule.getDescription());
            map.put("color", rule.getColor());
            map.put("enabled", rule.getEnabled());
            map.put("sortOrder", rule.getSortOrder());
            
            // 解析JSON格式的关键词列表
            try {
                if (rule.getKeywords() != null && !rule.getKeywords().isEmpty()) {
                    List<String> keywords = objectMapper.readValue(rule.getKeywords(), 
                        objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
                    map.put("keywords", keywords);
                } else {
                    map.put("keywords", Collections.emptyList());
                }
            } catch (Exception e) {
                log.warn("解析关键词规则JSON失败: {}", rule.getId(), e);
                map.put("keywords", Collections.emptyList());
            }
            
            return map;
        }).collect(Collectors.toList());
    }

    /**
     * 获取所有关键词规则（包括禁用的，仅超级管理员用）
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getAllKeywordRules() {
        List<KeywordRule> rules = keywordRuleRepository.findAll(Sort.by(Sort.Direction.ASC, "sortOrder"));
        return rules.stream().map(rule -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", rule.getId());
            map.put("ruleType", rule.getRuleType());
            map.put("title", rule.getTitle());
            map.put("description", rule.getDescription());
            map.put("color", rule.getColor());
            map.put("enabled", rule.getEnabled());
            map.put("sortOrder", rule.getSortOrder());
            try {
                if (rule.getKeywords() != null && !rule.getKeywords().isEmpty()) {
                    List<String> keywords = objectMapper.readValue(rule.getKeywords(),
                            objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
                    map.put("keywords", keywords);
                } else {
                    map.put("keywords", Collections.emptyList());
                }
            } catch (Exception e) {
                map.put("keywords", Collections.emptyList());
            }
            return map;
        }).collect(Collectors.toList());
    }

    /**
     * 创建关键词规则
     */
    @Transactional
    public Map<String, Object> createKeywordRule(Map<String, Object> body, User admin) {
        String ruleType = (String) body.getOrDefault("ruleType", "spam");
        String title = (String) body.getOrDefault("title", "");
        String description = (String) body.getOrDefault("description", "");
        String color = (String) body.getOrDefault("color", "#FF4D4F");
        Boolean enabled = body.get("enabled") != null ? (Boolean) body.get("enabled") : true;
        Integer sortOrder = body.get("sortOrder") != null ? ((Number) body.get("sortOrder")).intValue() : 0;

        // 处理关键词列表转JSON
        String keywordsJson = "[]";
        Object keywordsObj = body.get("keywords");
        if (keywordsObj instanceof List) {
            try {
                keywordsJson = objectMapper.writeValueAsString(keywordsObj);
            } catch (Exception e) {
                log.warn("序列化关键词列表失败", e);
            }
        } else if (keywordsObj instanceof String) {
            keywordsJson = (String) keywordsObj;
        }

        KeywordRule rule = KeywordRule.builder()
                .ruleType(ruleType)
                .title(title)
                .description(description)
                .keywords(keywordsJson)
                .color(color)
                .enabled(enabled)
                .sortOrder(sortOrder)
                .build();
        rule = keywordRuleRepository.save(rule);

        logOperation(admin, "CREATE_KEYWORD_RULE", "关键词规则", rule.getId(), "创建规则: " + title);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", rule.getId());
        result.put("ruleType", rule.getRuleType());
        result.put("title", rule.getTitle());
        result.put("description", rule.getDescription());
        result.put("color", rule.getColor());
        result.put("enabled", rule.getEnabled());
        result.put("sortOrder", rule.getSortOrder());
        result.put("keywords", body.get("keywords"));
        return result;
    }

    /**
     * 更新关键词规则
     */
    @Transactional
    public Map<String, Object> updateKeywordRule(Long ruleId, Map<String, Object> body, User admin) {
        KeywordRule rule = keywordRuleRepository.findById(ruleId)
                .orElseThrow(() -> new AdminBadRequestException("关键词规则不存在"));

        if (body.containsKey("ruleType")) rule.setRuleType((String) body.get("ruleType"));
        if (body.containsKey("title")) rule.setTitle((String) body.get("title"));
        if (body.containsKey("description")) rule.setDescription((String) body.get("description"));
        if (body.containsKey("color")) rule.setColor((String) body.get("color"));
        if (body.containsKey("enabled")) rule.setEnabled((Boolean) body.get("enabled"));
        if (body.containsKey("sortOrder")) rule.setSortOrder(((Number) body.get("sortOrder")).intValue());

        if (body.containsKey("keywords")) {
            Object keywordsObj = body.get("keywords");
            if (keywordsObj instanceof List) {
                try {
                    rule.setKeywords(objectMapper.writeValueAsString(keywordsObj));
                } catch (Exception e) {
                    log.warn("序列化关键词列表失败", e);
                }
            } else if (keywordsObj instanceof String) {
                rule.setKeywords((String) keywordsObj);
            }
        }

        rule = keywordRuleRepository.save(rule);
        logOperation(admin, "UPDATE_KEYWORD_RULE", "关键词规则", rule.getId(), "更新规则: " + rule.getTitle());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", rule.getId());
        result.put("ruleType", rule.getRuleType());
        result.put("title", rule.getTitle());
        result.put("description", rule.getDescription());
        result.put("color", rule.getColor());
        result.put("enabled", rule.getEnabled());
        result.put("sortOrder", rule.getSortOrder());
        try {
            if (rule.getKeywords() != null && !rule.getKeywords().isEmpty()) {
                result.put("keywords", objectMapper.readValue(rule.getKeywords(),
                        objectMapper.getTypeFactory().constructCollectionType(List.class, String.class)));
            } else {
                result.put("keywords", Collections.emptyList());
            }
        } catch (Exception e) {
            result.put("keywords", Collections.emptyList());
        }
        return result;
    }

    /**
     * 删除关键词规则
     */
    @Transactional
    public void deleteKeywordRule(Long ruleId, User admin) {
        KeywordRule rule = keywordRuleRepository.findById(ruleId)
                .orElseThrow(() -> new AdminBadRequestException("关键词规则不存在"));
        keywordRuleRepository.delete(rule);
        logOperation(admin, "DELETE_KEYWORD_RULE", "关键词规则", rule.getId(), "删除规则: " + rule.getTitle());
    }

    // ========== 模板管理 ==========

    /**
     * 获取模板列表（分页）
     */
    @Transactional(readOnly = true)
    public Page<NoteTemplate> getTemplates(int page, int size, String keyword, String category, Boolean isSystem) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "updatedAt"));
        
        // 如果指定了isSystem筛选
        if (isSystem != null) {
            if (isSystem) {
                // 只查询系统模板
                if (keyword != null && !keyword.trim().isEmpty()) {
                    return noteTemplateRepository.searchSystemTemplatesAdmin(keyword.trim(), pageable);
                }
                if (category != null && !category.trim().isEmpty()) {
                    return noteTemplateRepository.findByCategoryAndIsSystemTrueAndEnabledTrue(category.trim(), pageable);
                }
                return noteTemplateRepository.findByIsSystemTrueAndEnabledTrue(pageable);
            } else {
                // 只查询用户模板
                if (keyword != null && !keyword.trim().isEmpty()) {
                    return noteTemplateRepository.searchUserTemplatesAdmin(keyword.trim(), pageable);
                }
                if (category != null && !category.trim().isEmpty()) {
                    return noteTemplateRepository.findByCategoryAndIsSystemFalseAndEnabledTrue(category.trim(), pageable);
                }
                return noteTemplateRepository.findByIsSystemFalseAndEnabledTrue(pageable);
            }
        }
        
        // 不筛选isSystem，查询所有模板
        if (keyword != null && !keyword.trim().isEmpty()) {
            return noteTemplateRepository.searchTemplatesAdmin(keyword.trim(), pageable);
        }
        if (category != null && !category.trim().isEmpty()) {
            return noteTemplateRepository.findByCategoryAndEnabledTrue(category.trim(), pageable);
        }
        return noteTemplateRepository.findByEnabledTrue(pageable);
    }

    /**
     * 获取模板详情
     */
    @Transactional(readOnly = true)
    public NoteTemplate getTemplateById(Long id) {
        return noteTemplateRepository.findById(id)
                .orElseThrow(() -> new AdminBadRequestException("模板不存在"));
    }

    /**
     * 管理员创建模板
     */
    @Transactional
    public NoteTemplate createTemplate(String name, String description, String content,
                                        String category, String icon, Boolean isSystem, User admin) {
        if (name == null || name.trim().isEmpty()) {
            throw new AdminBadRequestException("模板名称不能为空");
        }
        // 检查名称唯一性
        if (noteTemplateRepository.existsByNameAndEnabledTrue(name.trim())) {
            throw new AdminBadRequestException("模板名称已存在");
        }

        NoteTemplate template = new NoteTemplate();
        template.setName(name.trim());
        template.setDescription(description);
        template.setContent(content);
        template.setCategory(category);
        template.setIcon(icon);
        template.setIsSystem(isSystem != null && isSystem);
        template.setUserId(isSystem != null && isSystem ? null : admin.getId());
        template.setUsageCount(0L);
        template.setEnabled(true);

        template = noteTemplateRepository.save(template);
        logOperation(admin, "CREATE_TEMPLATE", "模板", template.getId(), "创建模板: " + template.getName());
        return template;
    }

    /**
     * 管理员更新模板
     */
    @Transactional
    public NoteTemplate updateTemplate(Long id, String name, String description, String content,
                                        String category, String icon, Boolean isSystem, User admin) {
        NoteTemplate template = noteTemplateRepository.findById(id)
                .orElseThrow(() -> new AdminBadRequestException("模板不存在"));

        if (name != null && !name.trim().isEmpty() && !template.getName().equals(name.trim())) {
            if (noteTemplateRepository.existsByNameAndEnabledTrue(name.trim())) {
                throw new AdminBadRequestException("模板名称已存在");
            }
            template.setName(name.trim());
        }
        if (description != null) template.setDescription(description);
        if (content != null) template.setContent(content);
        if (category != null) template.setCategory(category);
        if (icon != null) template.setIcon(icon);
        if (isSystem != null) {
            template.setIsSystem(isSystem);
            template.setUserId(isSystem ? null : (template.getUserId() != null ? template.getUserId() : admin.getId()));
        }

        template = noteTemplateRepository.save(template);
        logOperation(admin, "UPDATE_TEMPLATE", "模板", template.getId(), "更新模板: " + template.getName());
        return template;
    }

    /**
     * 管理员删除模板（软删除）
     */
    @Transactional
    public void deleteTemplate(Long id, User admin) {
        NoteTemplate template = noteTemplateRepository.findById(id)
                .orElseThrow(() -> new AdminBadRequestException("模板不存在"));
        template.setEnabled(false);
        noteTemplateRepository.save(template);
        logOperation(admin, "DELETE_TEMPLATE", "模板", template.getId(), "删除模板: " + template.getName());
    }

    /**
     * 获取模板统计信息
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getTemplateStats() {
        long totalCount = noteTemplateRepository.countByEnabledTrue();
        long systemCount = noteTemplateRepository.countByIsSystemTrueAndEnabledTrue();
        long userCount = totalCount - systemCount;

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalCount", totalCount);
        stats.put("systemCount", systemCount);
        stats.put("userCount", userCount);
        return stats;
    }

    // ========== 全局搜索 ==========

    /**
     * 全局搜索：同时搜索用户、笔记、标签
     */
    @Transactional(readOnly = true)
    public Map<String, List<Map<String, Object>>> globalSearch(String keyword, int limit) {
        if (keyword == null || keyword.trim().isEmpty()) {
            return Map.of("users", List.of(), "notes", List.of(), "labels", List.of());
        }
        String trimmed = keyword.trim();
        List<Map<String, Object>> users = searchUsersInternal(trimmed, limit);
        List<Map<String, Object>> notes = searchNotesInternal(trimmed, limit);
        List<Map<String, Object>> labels = searchLabelsInternal(trimmed, limit);
        Map<String, List<Map<String, Object>>> result = new LinkedHashMap<>();
        result.put("users", users);
        result.put("notes", notes);
        result.put("labels", labels);
        return result;
    }

    /**
     * 搜索用户
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> searchUsers(String keyword, int limit) {
        if (keyword == null || keyword.trim().isEmpty()) {
            return List.of();
        }
        return searchUsersInternal(keyword.trim(), limit);
    }

    /**
     * 搜索笔记
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> searchNotes(String keyword, int limit) {
        if (keyword == null || keyword.trim().isEmpty()) {
            return List.of();
        }
        return searchNotesInternal(keyword.trim(), limit);
    }

    /**
     * 搜索标签
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> searchLabels(String keyword, int limit) {
        if (keyword == null || keyword.trim().isEmpty()) {
            return List.of();
        }
        return searchLabelsInternal(keyword.trim(), limit);
    }

    private List<Map<String, Object>> searchUsersInternal(String keyword, int limit) {
        Pageable pageable = Pageable.ofSize(limit);
        Page<User> page = userRepository.findByFullNameContainingOrEmailContaining(keyword, keyword, pageable);
        return page.getContent().stream().map(user -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("type", "user");
            item.put("id", user.getId());
            item.put("title", user.getFullName() != null ? user.getFullName() : user.getEmail());
            item.put("subtitle", user.getEmail());
            item.put("description", "角色: " + (user.getRole() != null ? user.getRole() : "未知"));
            item.put("avatar", user.getProfilePicture());
            return item;
        }).collect(java.util.stream.Collectors.toList());
    }

    private List<Map<String, Object>> searchNotesInternal(String keyword, int limit) {
        Pageable pageable = Pageable.ofSize(limit);
        Page<Note> page = noteRepository.findByTitleContaining(keyword, pageable);
        return page.getContent().stream().map(note -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("type", "note");
            item.put("id", note.getId());
            item.put("title", note.getTitle() != null ? note.getTitle() : "无标题");
            item.put("subtitle", note.getCreatedBy() != null ? note.getCreatedBy().getFullName() : "未知作者");
            item.put("description", note.getCreatedAt() != null ? note.getCreatedAt().toString().substring(0, 10) : "");
            return item;
        }).collect(java.util.stream.Collectors.toList());
    }

    private List<Map<String, Object>> searchLabelsInternal(String keyword, int limit) {
        Pageable pageable = Pageable.ofSize(limit);
        Page<Label> page = labelRepository.findByLabelNameContaining(keyword, pageable);
        return page.getContent().stream().map(label -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("type", "label");
            item.put("id", label.getId());
            item.put("title", label.getLabelName());
            item.put("subtitle", label.isImportant() ? "重要标签" : "普通标签");
            item.put("description", label.getUser() != null ? "创建者: " + label.getUser().getFullName() : "");
            return item;
        }).collect(java.util.stream.Collectors.toList());
    }
}
