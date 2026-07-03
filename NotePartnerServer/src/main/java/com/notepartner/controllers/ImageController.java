package com.notepartner.controllers;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.notepartner.common.result.R;
import com.notepartner.services.ImageService;
import com.notepartner.utility.ResponseSuccessUtils;

@RequestMapping("${app.api.prefix}/images")
@RestController
public class ImageController {

	@Autowired
	private ImageService imageService;

	@PostMapping("/upload")
	public ResponseEntity<R<String>> uploadImage(@RequestParam("file") MultipartFile file) {
		String imageUrl = imageService.uploadImage(file);
		return ResponseEntity.ok().body(R.ok(imageUrl, ResponseSuccessUtils.NOTE_PERSIST_SUCCESS));
	}

	/**
	 * 图片上传端点（兼容前端 imagesApi.ts 的 /image 路径）
	 * 前端期望：POST /api/v1/images/image
	 */
	@PostMapping("/image")
	public ResponseEntity<R<String>> uploadImageAlias(@RequestParam("file") MultipartFile file) {
		String imageUrl = imageService.uploadImage(file);
		return ResponseEntity.ok().body(R.ok(imageUrl, ResponseSuccessUtils.NOTE_PERSIST_SUCCESS));
	}
}
