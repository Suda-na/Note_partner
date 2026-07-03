package com.notepartner.file.controller;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.notepartner.file.service.ImageService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
@RequestMapping("/api/v1/files")
@RequiredArgsConstructor
public class FileController {

    private final ImageService imageService;

    /**
     * 默认头像 SVG（灰色圆形背景 + 白色人物剪影）
     */
    private static final byte[] DEFAULT_AVATAR_BYTES =
            "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\">"
                    .concat("<circle cx=\"50\" cy=\"50\" r=\"50\" fill=\"#C4C4C4\"/>")
                    .concat("<circle cx=\"50\" cy=\"38\" r=\"16\" fill=\"#FFFFFF\"/>")
                    .concat("<ellipse cx=\"50\" cy=\"80\" rx=\"28\" ry=\"22\" fill=\"#FFFFFF\"/>")
                    .concat("</svg>")
                    .getBytes(StandardCharsets.UTF_8);

    /**
     * 头像快捷端点：GET/HEAD /api/v1/files/avatars/{filename}
     * 支持 HEAD 请求（浏览器预检头像图片）
     */
    @RequestMapping(value = "/avatars/{filename}", method = {RequestMethod.GET, RequestMethod.HEAD})
    public ResponseEntity<Resource> getAvatar(@PathVariable String filename) {
        String objectName = "avatars/" + filename;
        return serveFile(objectName);
    }

    /**
     * 通用文件代理：GET/HEAD /api/v1/files/proxy/{objectPath}
     * objectPath 示例：images/xxx.jpg、avatars/xxx.jpg
     * 支持 HEAD 请求（浏览器预检头像图片）
     */
    @RequestMapping(value = "/proxy/{*objectPath}", method = {RequestMethod.GET, RequestMethod.HEAD})
    public ResponseEntity<Resource> proxyFile(@PathVariable String objectPath) {
        return serveFile(objectPath);
    }

    private ResponseEntity<Resource> serveFile(String objectName) {
        if (!imageService.exists(objectName)) {
            // 如果是头像请求，返回默认头像而非404
            if (objectName.startsWith("avatars/")) {
                log.info("头像文件不存在，返回默认头像: {}", objectName);
                ByteArrayResource defaultAvatar = new ByteArrayResource(DEFAULT_AVATAR_BYTES);
                return ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType("image/svg+xml"))
                        .header(HttpHeaders.CACHE_CONTROL, "public, max-age=300")
                        .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"default-avatar.svg\"")
                        .body(defaultAvatar);
            }
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }

        try {
            InputStream inputStream = imageService.getImageStream(objectName);
            Resource resource = new InputStreamResource(inputStream);

            // 根据后缀猜测Content-Type
            String contentType = MediaType.APPLICATION_OCTET_STREAM_VALUE;
            if (objectName.toLowerCase().endsWith(".jpg") || objectName.toLowerCase().endsWith(".jpeg")) {
                contentType = "image/jpeg";
            } else if (objectName.toLowerCase().endsWith(".png")) {
                contentType = "image/png";
            } else if (objectName.toLowerCase().endsWith(".gif")) {
                contentType = "image/gif";
            } else if (objectName.toLowerCase().endsWith(".webp")) {
                contentType = "image/webp";
            } else if (objectName.toLowerCase().endsWith(".svg")) {
                contentType = "image/svg+xml";
            } else if (objectName.toLowerCase().endsWith(".bmp")) {
                contentType = "image/bmp";
            }

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + objectName + "\"")
                    .body(resource);
        } catch (Exception e) {
            log.error("文件代理读取失败: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
}
