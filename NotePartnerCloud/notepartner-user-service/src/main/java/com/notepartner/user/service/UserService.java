package com.notepartner.user.service;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.notepartner.user.dto.ChangePasswordRequest;
import com.notepartner.user.dto.CollaboratorDto;
import com.notepartner.user.dto.UpdateProfileRequest;
import com.notepartner.user.dto.UserResponseDto;
import com.notepartner.user.entity.User;
import com.notepartner.user.feign.NoteFeignClient;
import com.notepartner.user.repository.UserRepository;
import com.notepartner.common.enums.UserRole;
import com.notepartner.common.enums.UserStatus;

import jakarta.persistence.criteria.Predicate;
import org.springframework.transaction.annotation.Transactional;
import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class UserService {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final NoteFeignClient noteFeignClient;

	public UserService(UserRepository userRepository, 
	                  PasswordEncoder passwordEncoder,
	                  NoteFeignClient noteFeignClient) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.noteFeignClient = noteFeignClient;
	}

	public List<UserResponseDto> getAllUsers() {
		List<User> users = userRepository.findAll();
		return users.stream()
				.map(this::getUserDtoFromUser)
				.collect(Collectors.toList());
	}

	public UserResponseDto getProfile(Long userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new RuntimeException("用户不存在"));
		UserResponseDto dto = getUserDtoFromUser(user);
		// 通过Feign获取笔记数量
		try {
			com.notepartner.common.result.R<Long> response = noteFeignClient.countByUserId(userId);
			Long noteCount = response != null ? response.getObject() : null;
			dto.setNoteCount(noteCount != null ? noteCount : 0L);
		} catch (Exception e) {
			log.warn("获取笔记数量失败: {}", e.getMessage());
			dto.setNoteCount(0L);
		}
		return dto;
	}

	public UserResponseDto updateProfile(Long userId, UpdateProfileRequest request) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new RuntimeException("用户不存在"));
		if (request.getFullName() != null && !request.getFullName().isBlank()) {
			// 清理XSS：对用户全名进行HTML转义
			user.setFullName(escapeHtml(request.getFullName()));
		}
		User savedUser = userRepository.save(user);
		return getUserDtoFromUser(savedUser);
	}

	public void changePassword(Long userId, ChangePasswordRequest request) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new RuntimeException("用户不存在"));
		if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
			throw new IllegalArgumentException("当前密码不正确");
		}
		user.setPassword(passwordEncoder.encode(request.getNewPassword()));
		userRepository.save(user);
	}

	@CacheEvict(value = {"userCache", "labels"}, allEntries = true)
	@Transactional(rollbackFor = Exception.class)
	public boolean deleteUser(Long userId) {
		try {
			User user = userRepository.findById(userId)
					.orElseThrow(() -> new RuntimeException("用户不存在"));
			// 软删除用户
			user.setStatus(UserStatus.INACTIVE);
			userRepository.save(user);
			return true;
		} catch (Exception exp) {
			log.error("删除用户失败", exp);
			throw new RuntimeException("删除用户失败: " + exp.getMessage());
		}
	}

	public UserResponseDto getUserDtoFromUser(User user) {
		UserResponseDto userDto = new UserResponseDto();
		userDto.setId(user.getId());
		userDto.setEmail(user.getEmail());
		userDto.setFullName(user.getFullName());
		userDto.setProfilePicture(user.getProfilePicture());
		userDto.setStatus(user.getStatus());
		userDto.setRole(user.getRole());
		userDto.setCreatedAt(user.getCreatedAt());
		userDto.setUpdatedAt(user.getUpdatedAt());
		return userDto;
	}

	// ---- 供 UserController（Feign 调用）使用的方法 ----

	public UserResponseDto convertToDto(User user) {
		return getUserDtoFromUser(user);
	}

	public User getUserByEmail(String email) {
		return userRepository.findByEmail(email).orElse(null);
	}

	public List<UserResponseDto> getUsersByIds(List<Long> ids) {
		List<User> users = userRepository.findAllById(ids);
		return users.stream()
				.map(this::getUserDtoFromUser)
				.collect(Collectors.toList());
	}

	public List<UserResponseDto> getUsersByEmails(List<String> emails) {
		List<User> users = userRepository.findAllByEmailIn(emails);
		return users.stream()
				.map(this::getUserDtoFromUser)
				.collect(Collectors.toList());
	}

	/**
	 * 检查用户是否存在，返回协作者信息
	 */
	public CollaboratorDto checkForUserExist(String email) {
		User user = userRepository.findByEmail(email)
				.orElseThrow(() -> new RuntimeException("用户不存在: " + email));
		return getCollaboratorDtoFromUser(user);
	}

	/**
	 * 将User转换为CollaboratorDto
	 */
	private CollaboratorDto getCollaboratorDtoFromUser(User user) {
		CollaboratorDto collaboratorDto = new CollaboratorDto();
		collaboratorDto.setEmail(user.getEmail());
		collaboratorDto.setName(user.getFullName());
		collaboratorDto.setId(user.getId());
		collaboratorDto.setProfilePicture(user.getProfilePicture());
		return collaboratorDto;
	}

	/**
	 * HTML转义，防止XSS攻击
	 */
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

	// ==================== 管理端方法 ====================

	/** 允许的排序字段白名单 */
	private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
			"id", "fullName", "email", "role", "status", "createdAt", "updatedAt"
	);

	/**
	 * 管理端：分页获取用户列表（支持搜索、状态、角色筛选）
	 */
	@Transactional(readOnly = true)
	public Page<UserResponseDto> getUsersForAdmin(int page, int size, String keyword,
												  String status, String role,
												  String sortBy, String sortOrder) {
		// 校验排序字段
		if (!ALLOWED_SORT_FIELDS.contains(sortBy)) {
			sortBy = "createdAt";
		}
		Sort sort = "asc".equalsIgnoreCase(sortOrder)
				? Sort.by(sortBy).ascending()
				: Sort.by(sortBy).descending();
		Pageable pageable = PageRequest.of(page, size, sort);

		// 构建动态查询条件
		Specification<User> spec = (root, query, cb) -> {
			java.util.List<Predicate> predicates = new java.util.ArrayList<>();

			if (keyword != null && !keyword.isBlank()) {
				String pattern = "%" + keyword.toLowerCase() + "%";
				predicates.add(cb.or(
						cb.like(cb.lower(root.get("fullName")), pattern),
						cb.like(cb.lower(root.get("email")), pattern)
				));
			}
			if (status != null && !status.isBlank()) {
				try {
					UserStatus userStatus = UserStatus.valueOf(status.toUpperCase());
					predicates.add(cb.equal(root.get("status"), userStatus));
				} catch (IllegalArgumentException ignored) {
					// 无效状态值，跳过筛选
				}
			}
			if (role != null && !role.isBlank()) {
				try {
					Integer roleValue = UserRole.fromString(role).getValue();
					predicates.add(cb.equal(root.get("role"), roleValue));
				} catch (IllegalArgumentException ignored) {
					// 无效角色值，跳过筛选
				}
			}
			return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
		};

		Page<User> userPage = userRepository.findAll(spec, pageable);
		return userPage.map(this::getUserDtoFromUser);
	}

	/**
	 * 管理端：更新用户角色
	 */
	@CacheEvict(value = {"userCache", "dashboardStats"}, allEntries = true)
	@Transactional
	public UserResponseDto updateUserRoleForAdmin(Long userId, Integer newRole) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new RuntimeException("用户不存在: " + userId));
		user.setRole(newRole);
		User saved = userRepository.save(user);
		log.info("管理端更新用户角色: userId={}, newRole={}", userId, newRole);
		return getUserDtoFromUser(saved);
	}

	/**
	 * 管理端：更新用户状态
	 */
	@CacheEvict(value = {"userCache", "dashboardStats", "userAuth"}, allEntries = true)
	@Transactional
	public UserResponseDto updateUserStatusForAdmin(Long userId, UserStatus newStatus) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new RuntimeException("用户不存在: " + userId));
		user.setStatus(newStatus);
		User saved = userRepository.save(user);
		log.info("管理端更新用户状态: userId={}, newStatus={}", userId, newStatus);
		return getUserDtoFromUser(saved);
	}

	/**
	 * 管理端：删除用户（软删除：设置状态为 INACTIVE）
	 */
	@CacheEvict(value = {"userCache", "labels", "dashboardStats", "userAuth"}, allEntries = true)
	@Transactional
	public void deleteUserForAdmin(Long userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new RuntimeException("用户不存在: " + userId));
		user.setStatus(UserStatus.INACTIVE);
		userRepository.save(user);
		log.info("管理端删除用户: userId={}", userId);
	}

	/**
	 * 管理端：批量更新用户状态
	 */
	@CacheEvict(value = {"userCache", "dashboardStats"}, allEntries = true)
	@Transactional
	public void batchUpdateUserStatusForAdmin(List<Long> userIds, UserStatus newStatus) {
		List<User> users = userRepository.findAllById(userIds);
		for (User user : users) {
			// 不允许修改超级管理员状态
			if (user.isSuperAdmin()) {
				log.warn("跳过超级管理员状态修改: userId={}", user.getId());
				continue;
			}
			user.setStatus(newStatus);
		}
		userRepository.saveAll(users);
		log.info("管理端批量更新用户状态: count={}, newStatus={}", users.size(), newStatus);
	}

	/**
	 * 管理端：重置用户密码（无需验证旧密码）
	 */
	@CacheEvict(value = {"userCache", "userAuth"}, allEntries = true)
	@Transactional
	public void resetPasswordForAdmin(Long userId, String newPassword) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new RuntimeException("用户不存在: " + userId));
		user.setPassword(passwordEncoder.encode(newPassword));
		userRepository.save(user);
		log.info("管理端重置用户密码: userId={}", userId);
	}

	/**
	 * 管理端：更新用户基本信息（姓名）
	 */
	@CacheEvict(value = {"userCache", "dashboardStats"}, allEntries = true)
	@Transactional
	public UserResponseDto updateUserInfoForAdmin(Long userId, String fullName) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new RuntimeException("用户不存在: " + userId));
		if (fullName != null && !fullName.isBlank()) {
			user.setFullName(escapeHtml(fullName));
		}
		User saved = userRepository.save(user);
		log.info("管理端更新用户信息: userId={}, fullName={}", userId, fullName);
		return getUserDtoFromUser(saved);
	}

	/**
	 * 管理端：批量删除用户（软删除）
	 */
	@CacheEvict(value = {"userCache", "labels", "dashboardStats"}, allEntries = true)
	@Transactional
	public void batchDeleteUsersForAdmin(List<Long> userIds) {
		List<User> users = userRepository.findAllById(userIds);
		for (User user : users) {
			if (user.isSuperAdmin()) {
				log.warn("跳过超级管理员删除: userId={}", user.getId());
				continue;
			}
			user.setStatus(UserStatus.INACTIVE);
		}
		userRepository.saveAll(users);
		log.info("管理端批量删除用户: count={}", users.size());
	}

}