package com.notepartner.services;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;

import org.springframework.security.crypto.password.PasswordEncoder;

import com.notepartner.dto.ChangePasswordRequest;
import com.notepartner.dto.CollaboratorDto;
import com.notepartner.dto.UpdateProfileRequest;
import com.notepartner.dto.UserResponseDto;
import com.notepartner.entities.Label;
import com.notepartner.entities.User;
import com.notepartner.exceptions.auth.TokenExpiredException;
import com.notepartner.exceptions.auth.TokenMissingOrInvalidException;
import com.notepartner.exceptions.users.UserNotDeletedException;
import com.notepartner.exceptions.users.UserNotFoundException;
import com.notepartner.repositories.LabelRepository;
import com.notepartner.repositories.NoteRepository;
import com.notepartner.repositories.SpecificNoteRepository;
import com.notepartner.repositories.UserRepository;
import com.notepartner.utility.NoteUtils;
import com.notepartner.utility.Utils.Status;
import com.notepartner.utility.Utils.TokenType;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.transaction.annotation.Transactional;
import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class UserService {

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private SpecificNoteRepository specificNoteRepository;

	@Autowired
	private LabelRepository labelRepository;

	@Autowired
	private NoteRepository noteRepository;

	@Autowired
	private JwtAuthenticationService jwtService;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private VerificationCodeService verificationCodeService;

	@Value("${avatar.upload.dir:uploads/avatars}")
	private String avatarUploadDir;

	@Value("${app.api.prefix}")
	private String apiPrefix;

	public List<UserResponseDto> getAllUsers() {
		// 返回所有用户，不限制角色和状态（管理员也可作为协作者）
		List<User> users = userRepository.findAll();
		List<UserResponseDto> usersDtoList = users.stream().map(user -> getUserDtoFromUser(user))
				.collect(Collectors.toList());
		return usersDtoList;
	}

	/**
	 * @deprecated 步骤 4：使用 @AuthenticationPrincipal User 替代
	 */
	@Deprecated
	public User getUserFromHttpRequest(HttpServletRequest httpRequest) {
		Cookie[] cookiesArray = httpRequest.getCookies();
		String accessTokenString = null;
		String refreshTokenString = null;
		if (cookiesArray != null) {
			for (Cookie cookie : cookiesArray) {
				if (TokenType.ACCESS_TOKEN.getValue().equals(cookie.getName())) {
					accessTokenString = cookie.getValue();
					if (accessTokenString == null) {
						throw new TokenMissingOrInvalidException("Access token not found in request cookies");
					} else if (!jwtService.isAccessToken(accessTokenString)) {
						throw new TokenMissingOrInvalidException("Access token is Invalid!");
					} else if (jwtService.isTokenExpired(accessTokenString)) {
						throw new TokenExpiredException("Access token has expired!");
					}

				} else if (TokenType.REFRESH_TOKEN.getValue().equals(cookie.getName())) {
					refreshTokenString = cookie.getValue();
					if (refreshTokenString == null) {
						throw new TokenMissingOrInvalidException("Refresh token not found in request cookies");
					} else if (!jwtService.isRefreshToken(refreshTokenString)) {
						throw new TokenMissingOrInvalidException("Refresh token is Invalid!");
					} else if (jwtService.isTokenExpired(refreshTokenString)) {
						throw new TokenExpiredException("Refresh token has expired!");
					}
				}
			}
		} else {
			throw new TokenMissingOrInvalidException("Cookies are missing from the request");
		}
		return getUserFromJwt(accessTokenString);
	}

	public User getUserFromJwt(String jwt) {
		final String userEmail = jwtService.extractUsername(jwt);
		User user = userRepository.findByEmail(userEmail)
				.orElseThrow(() -> new UserNotFoundException("User not found with email: " + userEmail));
		return user;
	}

	// 步骤 7：使用批量操作优化 deleteUser
	// 步骤 8：统一为软删除策略
	@CacheEvict(value = {"userCache", "labels"}, allEntries = true)
	@Transactional(rollbackFor = Exception.class)
	public boolean deleteUser(User currentUser) {
		try {
			User user = userRepository.findByEmail(currentUser.getEmail())
					.orElseThrow(() -> new UserNotFoundException());

			// 1. 批量清理 note_label（替代逐条删除）
			List<Label> userLabels = labelRepository.findAllByUserOrderByLabelName(user);
			if (!userLabels.isEmpty()) {
				List<Long> labelIds = userLabels.stream().map(Label::getId).collect(Collectors.toList());
				specificNoteRepository.deleteLabelsByLabelIdBatch(labelIds);  // 批量
			}

			// 2. 批量删除标签
			labelRepository.deleteAllByUser(user);

			// 3. 清理协作者关系（批量）
			specificNoteRepository.deleteAllCollaboratorsByUserId(user.getId());

			// 4. 删除用户的 SpecificNote
			specificNoteRepository.deleteAllByUser(user);

			// 5. 软删除用户
			user.setStatus(Status.INACTIVE);
			userRepository.save(user);
			return true;
		} catch (Exception exp) {
			log.error(NoteUtils.ERROR_DELETING_USER, exp);
			throw new UserNotDeletedException(exp.getMessage());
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

	public CollaboratorDto getCollaboratorDtoFromUser(User user) {
		CollaboratorDto collaboratorDto = new CollaboratorDto();
		collaboratorDto.setEmail(user.getEmail());
		collaboratorDto.setName(user.getFullName());
		collaboratorDto.setId(user.getId());
		collaboratorDto.setProfilePicture(user.getProfilePicture());
		return collaboratorDto;
	}

	public CollaboratorDto checkForUserExist(String email) {
		User user = userRepository.findByEmail(email)
				.orElseThrow(() -> new UserNotFoundException("User with this email does not exist"));
		// 移除角色限制，允许任何角色的用户作为协作者
		CollaboratorDto collaboratorDto = getCollaboratorDtoFromUser(user);
		return collaboratorDto;
	}

	@CacheEvict(value = {"userCache", "labels"}, allEntries = true)
	public UserResponseDto updateProfile(User currentUser, UpdateProfileRequest request) {
		User user = userRepository.findByEmail(currentUser.getEmail())
				.orElseThrow(() -> new UserNotFoundException("用户不存在"));
		if (request.getFullName() != null && !request.getFullName().isBlank()) {
			// 清理XSS：对用户全名进行HTML转义
			user.setFullName(escapeHtml(request.getFullName()));
		}
		User savedUser = userRepository.save(user);
		return getUserDtoFromUser(savedUser);
	}

	public void changePassword(User currentUser, ChangePasswordRequest request) {
		// 校验邮箱验证码（管理员修改密码时跳过验证码验证）
		if (!currentUser.isAdmin()) {
			// 非管理员必须提供验证码
			if (request.getVerificationCode() == null || request.getVerificationCode().isEmpty()) {
				throw new IllegalArgumentException("验证码不能为空");
			}
			if (!verificationCodeService.verifyPasswordCode(currentUser.getEmail(), request.getVerificationCode())) {
				throw new IllegalArgumentException("验证码错误或已过期");
			}
		}
		User user = userRepository.findByEmail(currentUser.getEmail())
				.orElseThrow(() -> new UserNotFoundException("用户不存在"));
		if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
			throw new IllegalArgumentException("当前密码不正确");
		}
		user.setPassword(passwordEncoder.encode(request.getNewPassword()));
		userRepository.save(user);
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

	/**
	 * 上传用户头像
	 */
	@CacheEvict(value = {"userCache", "labels"}, allEntries = true)
	public User uploadAvatar(User currentUser, org.springframework.web.multipart.MultipartFile file) throws Exception {
		User user = userRepository.findByEmail(currentUser.getEmail())
				.orElseThrow(() -> new UserNotFoundException("用户不存在"));
		
		// 生成唯一的文件名
		String originalFilename = file.getOriginalFilename();
		String extension = "";
		if (originalFilename != null && originalFilename.contains(".")) {
			extension = originalFilename.substring(originalFilename.lastIndexOf("."));
		}
		String fileName = "avatar_" + user.getId() + "_" + System.currentTimeMillis() + extension;
		
		// 保存文件到本地（使用绝对路径避免 Tomcat 工作目录变化问题）
		Path uploadPath = Paths.get(avatarUploadDir).toAbsolutePath().normalize();
		if (!Files.exists(uploadPath)) {
			Files.createDirectories(uploadPath);
		}
		
		Path destPath = uploadPath.resolve(fileName);
		file.transferTo(destPath.toFile());
		
		// 更新用户头像URL（与 FileController 的 @RequestMapping("${app.api.prefix}/files") 对齐）
		String avatarUrl = apiPrefix + "/files/avatars/" + fileName;
		user.setProfilePicture(avatarUrl);
		
		return userRepository.save(user);
	}

}
