package com.notepartner.file.service;

import io.minio.StatObjectResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;

/**
 * 图片/头像服务
 * 封装 MinIO 操作，并统一对外返回可通过网关访问的代理 URL
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ImageService {

    private final MinioService minioService;

    @Value("${image.base.url:http://localhost:8080/api/v1/files/proxy}")
    private String baseUrl;

    /**
     * 上传普通图片
     *
     * @param file 图片文件
     * @return 可通过网关访问的图片 URL
     */
    public String uploadImage(MultipartFile file) {
        String fullUrl = minioService.uploadImage(file);
        return toProxyUrl(fullUrl, "images");
    }

    /**
     * 上传头像
     *
     * @param file 头像文件
     * @return 可通过网关访问的头像 URL
     */
    public String uploadAvatar(MultipartFile file) {
        String fullUrl = minioService.uploadAvatar(file);
        return toProxyUrl(fullUrl, "avatars");
    }

    /**
     * 将 MinIO 返回的完整 URL 转换为统一的网关代理 URL
     * 例如：http://localhost:8089/api/v1/images/avatars/xxx.jpg
     * 转换为：http://localhost:8080/api/v1/files/proxy/avatars/xxx.jpg
     */
    private String toProxyUrl(String fullUrl, String prefix) {
        if (fullUrl == null || fullUrl.isBlank()) {
            return null;
        }

        // 如果已经是代理 URL，直接返回
        if (fullUrl.contains("/files/proxy/")) {
            return fullUrl;
        }

        // 提取文件名
        int lastSlash = fullUrl.lastIndexOf('/');
        if (lastSlash == -1 || lastSlash == fullUrl.length() - 1) {
            log.warn("无法从 URL 中提取文件名: {}", fullUrl);
            return fullUrl;
        }

        String filename = fullUrl.substring(lastSlash + 1);
        String proxyUrl = baseUrl + "/" + prefix + "/" + filename;
        log.info("图片 URL 转换: {} -> {}", fullUrl, proxyUrl);
        return proxyUrl;
    }

    /**
     * 判断 MinIO 中是否存在指定对象
     *
     * @param objectName 对象路径，如 avatars/xxx.jpg
     * @return 是否存在
     */
    public boolean exists(String objectName) {
        try {
            StatObjectResponse stat = minioService.statObject(objectName);
            boolean exists = stat != null;
            log.debug("检查文件是否存在: objectName={}, exists={}", objectName, exists);
            return exists;
        } catch (Exception e) {
            log.warn("检查文件是否存在失败: {}", objectName, e);
            return false;
        }
    }

    /**
     * 获取文件输入流
     *
     * @param objectName 对象路径
     * @return 输入流
     */
    public InputStream getImageStream(String objectName) {
        return minioService.getObject(objectName);
    }
}
