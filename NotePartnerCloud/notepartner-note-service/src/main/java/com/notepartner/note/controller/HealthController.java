package com.notepartner.note.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;

/**
 * 健康检查控制器
 * 提供应用健康状态端点，用于负载均衡器、Kubernetes探针等监控
 */
@RestController
@RequestMapping("${app.api.prefix}/health")
public class HealthController {

    /**
     * 简单健康检查端点
     * 返回应用状态和基本信息
     */
    @GetMapping
    public ResponseEntity<Map<String, Object>> healthCheck() {
        Map<String, Object> response = new HashMap<>();
        response.put("status", "UP");
        response.put("timestamp", LocalDateTime.now(ZoneId.of("Asia/Shanghai")).toString());
        response.put("service", "NotePartner");
        response.put("version", "0.0.1-SNAPSHOT");
        response.put("description", "协作式笔记管理系统");
        
        return ResponseEntity.ok(response);
    }

    /**
     * 详细健康检查端点（可选）
     * 返回更多应用状态信息
     */
    @GetMapping("/detail")
    public ResponseEntity<Map<String, Object>> detailedHealthCheck() {
        Map<String, Object> response = new HashMap<>();
        response.put("status", "UP");
        response.put("timestamp", LocalDateTime.now(ZoneId.of("Asia/Shanghai")).toString());
        response.put("service", "NotePartner");
        response.put("version", "0.0.1-SNAPSHOT");
        
        // 系统信息
        Map<String, Object> system = new HashMap<>();
        system.put("java.version", System.getProperty("java.version"));
        system.put("os.name", System.getProperty("os.name"));
        system.put("os.arch", System.getProperty("os.arch"));
        system.put("available.processors", Runtime.getRuntime().availableProcessors());
        system.put("free.memory", Runtime.getRuntime().freeMemory() / (1024 * 1024) + " MB");
        system.put("total.memory", Runtime.getRuntime().totalMemory() / (1024 * 1024) + " MB");
        response.put("system", system);
        
        // 应用信息
        Map<String, Object> application = new HashMap<>();
        application.put("name", "NotePartner");
        application.put("description", "协作式笔记管理系统");
        application.put("api.prefix", "/api/v1");
        application.put("server.port", "8080");
        response.put("application", application);
        
        return ResponseEntity.ok(response);
    }


}
