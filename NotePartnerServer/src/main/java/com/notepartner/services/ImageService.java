package com.notepartner.services;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.notepartner.exceptions.notes.NoteNotPersistedException;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class ImageService {

	@Value("${image.upload.dir:uploads}")
	private String uploadDir;

	@Value("${image.base.url:http://localhost:8080/api/v1/images}")
	private String baseUrl;

	public String uploadImage(MultipartFile file) {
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
