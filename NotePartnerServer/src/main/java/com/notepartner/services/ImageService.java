package com.notepartner.services;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.notepartner.exceptions.notes.InvalidImageException;
import com.notepartner.exceptions.notes.NoteNotPersistedException;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class ImageService {

	@Value("${image.upload.dir:uploads}")
	private String uploadDir;

	@Value("${image.base.url:http://localhost:8080/api/v1/images}")
	private String baseUrl;

	@Value("${image.max.size:10485760}")
	private long maxFileSize;

	private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
			"image/jpeg",
			"image/png",
			"image/gif",
			"image/webp",
			"image/bmp",
			"image/svg+xml"
	);

	public String uploadImage(MultipartFile file) {
		// 验证文件类型
		String contentType = file.getContentType();
		if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())) {
			throw new InvalidImageException("Only image files are allowed (JPEG, PNG, GIF, WebP, BMP, SVG)");
		}

		// 验证文件大小
		if (file.getSize() > maxFileSize) {
			throw new InvalidImageException("Image file size exceeds the maximum limit of 10MB");
		}

		try {
			Path uploadPath = Paths.get(uploadDir).toAbsolutePath().normalize();
			if (!Files.exists(uploadPath)) {
				Files.createDirectories(uploadPath);
			}

			String originalFilename = file.getOriginalFilename();
			String extension = "";
			if (originalFilename != null && originalFilename.contains(".")) {
				extension = originalFilename.substring(originalFilename.lastIndexOf("."));
			}

			String filename = UUID.randomUUID().toString() + extension;
			Path filePath = uploadPath.resolve(filename);
			Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);

			String url = baseUrl + "/" + filename;
			log.info("Image uploaded successfully: {}", url);
			return url;
		} catch (IOException ex) {
			log.error("Failed to upload image: {}", ex.getMessage());
			throw new NoteNotPersistedException("Failed to upload image: " + ex.getMessage());
		}
	}
}
