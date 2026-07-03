package com.notepartner.note.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class RegistrationDto {
	@NotBlank(message = "邮箱不能为空")
	@Email(message = "邮箱地址无效")
	private String email;

	@NotBlank(message = "密码不能为空")
	@Size(min = 8, max = 16, message = "密码长度必须为8-16位")
	@Pattern(regexp = "^(?=.*\\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\\W_])(?!.*\\s).{8,16}$",
	         message = "密码必须包含数字、小写字母、大写字母、特殊字符，不能有空格")
	private String password;

	@NotBlank(message = "姓名不能为空")
	private String fullName;

	@Size(min = 6, max = 6, message = "验证码必须为6位")
	private String verificationCode;

	public RegistrationDto() {
		super();
	}

	public RegistrationDto(String email, String password, String fullName, String verificationCode) {
		super();
		this.email = email;
		this.password = password;
		this.fullName = fullName;
		this.verificationCode = verificationCode;
	}

	public String getEmail() {
		return email;
	}

	public void setEmail(String email) {
		this.email = email;
	}

	public String getPassword() {
		return password;
	}

	public void setPassword(String password) {
		this.password = password;
	}

	public String getFullName() {
		return fullName;
	}

	public void setFullName(String fullName) {
		this.fullName = fullName;
	}

	public String getVerificationCode() {
		return verificationCode;
	}

	public void setVerificationCode(String verificationCode) {
		this.verificationCode = verificationCode;
	}
}

