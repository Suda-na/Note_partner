package com.notepartner.controllers;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.notepartner.responses.ErrorResponse;

@RequestMapping("${app.api.prefix}/files")
@RestController
public class FileController {

	@Value("${avatar.upload.dir:uploads/avatars}")
	private String avatarUploadDir;

	/**
	 * 获取头像文件
	 */
	@GetMapping("/avatars/{filename}")
	public ResponseEntity<?> getAvatar(@PathVariable String filename) {
		// 安全校验：防止路径遍历攻击
		if (filename == null || filename.trim().isEmpty()) {
			return ResponseEntity.status(HttpStatus.BAD_REQUEST)
					.body(new ErrorResponse(HttpStatus.BAD_REQUEST.value(), "文件名不能为空"));
		}
		
		// 拒绝包含..的路径
		if (filename.contains("..")) {
			return ResponseEntity.status(HttpStatus.BAD_REQUEST)
					.body(new ErrorResponse(HttpStatus.BAD_REQUEST.value(), "文件名包含非法字符"));
		}
		
		// 只允许字母、数字、点、连字符、下划线
		if (!filename.matches("[a-zA-Z0-9._-]+")) {
			return ResponseEntity.status(HttpStatus.BAD_REQUEST)
					.body(new ErrorResponse(HttpStatus.BAD_REQUEST.value(), "文件名包含非法字符"));
		}
		
		// 规范化路径并确保在目录内
		try {
			Path avatarDir = Paths.get(avatarUploadDir).toAbsolutePath().normalize();
			Path filePath = avatarDir.resolve(filename).normalize();
			
			// 确保解析后的路径仍在avatarDir内
			if (!filePath.startsWith(avatarDir)) {
				return ResponseEntity.status(HttpStatus.BAD_REQUEST)
						.body(new ErrorResponse(HttpStatus.BAD_REQUEST.value(), "文件路径非法"));
			}
			
			Resource resource = new FileSystemResource(filePath.toFile());
			
			if (!resource.exists()) {
				return ResponseEntity.status(HttpStatus.NOT_FOUND)
						.body(new ErrorResponse(HttpStatus.NOT_FOUND.value(), "文件不存在"));
			}
			
			// 确定内容类型
			String contentType = Files.probeContentType(filePath);
			if (contentType == null) {
				contentType = MediaType.APPLICATION_OCTET_STREAM_VALUE;
			}
			
			return ResponseEntity.ok()
					.contentType(MediaType.parseMediaType(contentType))
					.header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
					.body(resource);
		} catch (IOException e) {
			return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
					.body(new ErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR.value(), "文件读取失败"));
		}
	}
}
