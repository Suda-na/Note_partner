package com.notepartner.controllers;

import com.notepartner.dto.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.util.Map;
import java.util.Objects;

import com.notepartner.entities.User;
import com.notepartner.enums.UserRole;
import com.notepartner.responses.ErrorResponse;
import com.notepartner.responses.SuccessResponse;
import com.notepartner.services.AuthenticationService;
import com.notepartner.services.UserService;
import com.notepartner.services.VerificationCodeService;
import com.notepartner.utility.ResponseSuccessUtils;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@RequestMapping("${app.api.prefix}/auth")
@RestController
public class AuthenticationController {

	private final UserService userService;

	private final AuthenticationService authenticationService;

	private final VerificationCodeService verificationCodeService;

	public AuthenticationController(AuthenticationService authenticationService, UserService userService, VerificationCodeService verificationCodeService) {
		this.authenticationService = authenticationService;
		this.userService = userService;
		this.verificationCodeService = verificationCodeService;
	}

	@PostMapping("/signup")
	public ResponseEntity<SuccessResponse> register(@Valid @RequestBody RegistrationDto registerDto) {
		User registeredUser = authenticationService.signUp(registerDto);
		UserResponseDto userResponseDto = userService.getUserDtoFromUser(registeredUser);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.USER_REGISTRATION_SUCCESS, userResponseDto));
	}

	@PostMapping("/forgot")
	public ResponseEntity<Boolean> forgotPassword(@RequestParam String email) {
		boolean isSent = authenticationService.forgot(email);
		return ResponseEntity.ok(isSent);
	}

	// 修复 BUG-BE-02：补充忘记密码流程的验证码校验与密码重置端点
	@PostMapping("/verify-otp")
	public ResponseEntity<SuccessResponse> verifyOtp(@RequestParam String email,
			@RequestParam String otp) {
		boolean isValid = authenticationService.verifyOtp(email, otp);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(),
						isValid ? "验证码校验成功" : "验证码错误或已过期", isValid));
	}

	@PostMapping("/reset-password")
	public ResponseEntity<SuccessResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
		boolean isReset = authenticationService.resetPassword(request.getEmail(), request.getOtp(), request.getNewPassword());
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(),
						isReset ? "密码重置成功" : "密码重置失败，验证码错误或已过期", isReset));
	}

	// 发送注册验证码
	@PostMapping("/send-register-code")
	public ResponseEntity<SuccessResponse> sendRegisterCode(@RequestParam String email) {
		boolean isSent = verificationCodeService.sendRegisterCode(email);
		if (!isSent) {
			return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
					.body(new SuccessResponse(HttpStatus.TOO_MANY_REQUESTS.value(), "验证码发送过于频繁，请稍后再试", false));
		}
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "验证码已发送至 " + email, true));
	}

	// 发送修改密码验证码（需要认证，获取当前用户邮箱）
	@PostMapping("/send-password-code")
	public ResponseEntity<SuccessResponse> sendPasswordCode(@AuthenticationPrincipal User user) {
		String email = user.getEmail();
		boolean isSent = verificationCodeService.sendPasswordCode(email);
		if (!isSent) {
			return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
					.body(new SuccessResponse(HttpStatus.TOO_MANY_REQUESTS.value(), "验证码发送过于频繁，请稍后再试", false));
		}
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "验证码已发送至 " + email, true));
	}

	@PostMapping("/login")
	public ResponseEntity<?> authenticate(@RequestBody LoginDto loginUserDto,
			HttpServletRequest request, HttpServletResponse response) {
		User authenticatedUser = authenticationService.authenticate(loginUserDto, request, response);
		UserResponseDto userResponseDto = userService.getUserDtoFromUser(authenticatedUser);
		// 返回包含 expiresIn 的响应，支持前端自动刷新 Token
		Map<String, Object> responseData = Map.of(
				"statusCode", HttpStatus.OK.value(),
				"message", ResponseSuccessUtils.USER_LOGIN_SUCCESS,
				"object", userResponseDto,
				"expiresIn", authenticationService.getAccessTokenDurationMs() / 1000
		);
		return ResponseEntity.ok().body(responseData);
	}

	@PostMapping("/refresh-token")
	public ResponseEntity<?> refreshToken(HttpServletRequest request, HttpServletResponse response) {
		User authUser = authenticationService.refreshAuthToken(request, response);
		UserResponseDto userResponseDto = userService.getUserDtoFromUser(authUser);
		// 返回包含 expiresIn 的响应，支持前端自动刷新 Token
		Map<String, Object> responseData = Map.of(
				"statusCode", HttpStatus.OK.value(),
				"message", ResponseSuccessUtils.TOKEN_REFRESH_SUCCESS,
				"object", userResponseDto,
				"expiresIn", authenticationService.getAccessTokenDurationMs() / 1000
		);
		return ResponseEntity.ok().body(responseData);
	}

	// 步骤 4：使用 @AuthenticationPrincipal 替代 getUserFromHttpRequest
	@GetMapping("/validate")
	public ResponseEntity<?> validateUser(@AuthenticationPrincipal User authUser,
			HttpServletResponse httpResponse) {
		UserResponseDto userResponseDto = userService.getUserDtoFromUser(authUser);
		// 返回 expiresIn 支持前端页面刷新后重启 Token 自动刷新定时器
		Map<String, Object> responseData = Map.of(
				"statusCode", HttpStatus.OK.value(),
				"message", ResponseSuccessUtils.USER_VALIDATION_SUCCESS,
				"object", userResponseDto,
				"expiresIn", authenticationService.getAccessTokenDurationMs() / 1000
		);
		return ResponseEntity.ok().body(responseData);
	}

	@DeleteMapping("/logout")
	public ResponseEntity<SuccessResponse> logoutUser(HttpServletRequest request, HttpServletResponse response) {
		authenticationService.logoutAuthUser(request, response);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.USER_LOGOUT_SUCCESS, true));
	}

	// 管理员注册（公开端点，无需认证）
	@PostMapping("/admin/signup")
	public ResponseEntity<SuccessResponse> adminRegister(@Valid @RequestBody RegistrationDto registerDto) {
		User registeredUser = authenticationService.adminSignUp(registerDto);
		UserResponseDto userResponseDto = userService.getUserDtoFromUser(registeredUser);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.USER_REGISTRATION_SUCCESS, userResponseDto));
	}

	// 管理员更新个人信息
	@PutMapping("/profile")
	public ResponseEntity<SuccessResponse> updateProfile(@AuthenticationPrincipal User authUser,
			@Valid @RequestBody UpdateProfileRequest request) {
		UserResponseDto updatedUser = userService.updateProfile(authUser, request);
		return ResponseEntity.ok().body(new SuccessResponse(HttpStatus.OK.value(), "个人信息更新成功", updatedUser));
	}

	// 管理员修改密码（简化版，不需要验证码）
	@PutMapping("/change-password")
	public ResponseEntity<SuccessResponse> changePassword(@AuthenticationPrincipal User authUser,
			@RequestBody Map<String, String> request) {
		String oldPassword = request.get("oldPassword");
		String newPassword = request.get("newPassword");
		
		if (oldPassword == null || oldPassword.isEmpty()) {
			return ResponseEntity.badRequest().body(new SuccessResponse(HttpStatus.BAD_REQUEST.value(), "原密码不能为空", false));
		}
		if (newPassword == null || newPassword.isEmpty()) {
			return ResponseEntity.badRequest().body(new SuccessResponse(HttpStatus.BAD_REQUEST.value(), "新密码不能为空", false));
		}
		if (newPassword.length() < 6) {
			return ResponseEntity.badRequest().body(new SuccessResponse(HttpStatus.BAD_REQUEST.value(), "新密码长度不能少于6位", false));
		}
		
		// 创建简化版的ChangePasswordRequest（不需要验证码）
		ChangePasswordRequest changePasswordRequest = new ChangePasswordRequest();
		changePasswordRequest.setCurrentPassword(oldPassword);
		changePasswordRequest.setNewPassword(newPassword);
		changePasswordRequest.setVerificationCode("000000"); // 管理员修改密码不需要验证码，使用占位符
		
		try {
			// 直接调用UserService的changePassword方法，跳过验证码验证
			userService.changePassword(authUser, changePasswordRequest);
			return ResponseEntity.ok().body(new SuccessResponse(HttpStatus.OK.value(), "密码修改成功", true));
		} catch (IllegalArgumentException e) {
			return ResponseEntity.badRequest().body(new SuccessResponse(HttpStatus.BAD_REQUEST.value(), e.getMessage(), false));
		}
	}

	// 管理员上传头像
	@PostMapping("/avatar")
	public ResponseEntity<SuccessResponse> uploadAvatar(@AuthenticationPrincipal User authUser,
			@RequestParam("avatar") org.springframework.web.multipart.MultipartFile file) {
		if (file.isEmpty()) {
			return ResponseEntity.badRequest().body(new SuccessResponse(HttpStatus.BAD_REQUEST.value(), "请选择要上传的文件", false));
		}
		
		// 验证文件类型
		String contentType = file.getContentType();
		if (contentType == null || !contentType.startsWith("image/")) {
			return ResponseEntity.badRequest().body(new SuccessResponse(HttpStatus.BAD_REQUEST.value(), "请选择图片文件", false));
		}
		
		// 验证文件大小（最大10MB）
		if (file.getSize() > 10 * 1024 * 1024) {
			return ResponseEntity.badRequest().body(new SuccessResponse(HttpStatus.BAD_REQUEST.value(), "图片大小不能超过10MB", false));
		}
		
		try {
			// 保存头像文件并更新用户信息
			User updatedUser = userService.uploadAvatar(authUser, file);
			UserResponseDto userResponseDto = userService.getUserDtoFromUser(updatedUser);
			return ResponseEntity.ok().body(new SuccessResponse(HttpStatus.OK.value(), "头像上传成功", userResponseDto));
		} catch (Exception e) {
			return ResponseEntity.badRequest().body(new SuccessResponse(HttpStatus.BAD_REQUEST.value(), "头像上传失败: " + e.getMessage(), false));
		}
	}

	@PostMapping("/admin/login")
	public ResponseEntity<?> adminLogin(@RequestBody LoginDto loginUserDto,
			HttpServletRequest request, HttpServletResponse response) {
		// 先认证用户（不设置 Cookie）
		User authenticatedUser = authenticationService.authenticate(loginUserDto);
		// 检查是否为管理员角色
		if (authenticatedUser.getRole() != UserRole.ADMIN.getValue() && authenticatedUser.getRole() != UserRole.SUPER_ADMIN.getValue()) {
			return ResponseEntity.status(HttpStatus.FORBIDDEN)
					.body(new ErrorResponse(HttpStatus.FORBIDDEN.value(), "该账号不是管理员账号"));
		}
		// 角色校验通过后才设置 Cookie
		boolean isSecure = request.isSecure();
		authenticationService.setTokensAndCookies(authenticatedUser, response, isSecure);
		UserResponseDto userResponseDto = userService.getUserDtoFromUser(authenticatedUser);
		// 返回包含 expiresIn 的响应，支持前端自动刷新 Token
		Map<String, Object> responseData = Map.of(
				"statusCode", HttpStatus.OK.value(),
				"message", ResponseSuccessUtils.USER_LOGIN_SUCCESS,
				"object", userResponseDto,
				"expiresIn", authenticationService.getAccessTokenDurationMs() / 1000
		);
		return ResponseEntity.ok().body(responseData);
	}

}
