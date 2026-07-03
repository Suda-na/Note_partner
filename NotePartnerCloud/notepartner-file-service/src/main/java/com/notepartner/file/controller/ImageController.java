package com.notepartner.file.controller;

import com.notepartner.common.result.R;
import com.notepartner.file.service.ImageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * 图片/头像上传接口
 * 提供 /api/v1/images/image 和 /api/v1/images/avatar 两个上传端点
 * 同时提供 /api/v1/images/proxy/{objectPath} 文件代理端点（GET/HEAD）
 */
@RestController
@RequestMapping("/api/v1/images")
@RequiredArgsConstructor
public class ImageController {

    private final ImageService imageService;

    /**
     * 上传普通图片
     *
     * @param file 图片文件
     * @return 图片访问 URL
     */
    @PostMapping("/image")
    public ResponseEntity<R<String>> uploadImage(@RequestParam("file") MultipartFile file) {
        String imageUrl = imageService.uploadImage(file);
        return ResponseEntity.ok(R.ok(imageUrl, "图片上传成功"));
    }

    /**
     * 上传头像
     *
     * @param file 头像文件
     * @return 头像访问 URL
     */
    @PostMapping("/avatar")
    public ResponseEntity<R<String>> uploadAvatar(@RequestParam("file") MultipartFile file) {
        String avatarUrl = imageService.uploadAvatar(file);
        return ResponseEntity.ok(R.ok(avatarUrl, "头像上传成功"));
    }
}
