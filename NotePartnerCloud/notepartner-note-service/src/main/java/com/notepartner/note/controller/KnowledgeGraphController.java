package com.notepartner.note.controller;

import com.notepartner.note.dto.SuccessResponse;
import com.notepartner.note.service.KnowledgeGraphService;
import com.notepartner.note.repository.UserRepository;
import com.notepartner.note.entity.User;
import com.notepartner.note.exceptions.users.UserNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

import com.alibaba.csp.sentinel.slots.block.BlockException;
import com.alibaba.csp.sentinel.annotation.SentinelResource;
import lombok.extern.slf4j.Slf4j;

/**
 * 知识图谱控制器
 * 提供知识图谱数据查询接口
 */
@Slf4j
@RestController
@RequestMapping("${app.api.prefix}/note/graph")
public class KnowledgeGraphController {

    @Autowired
    private KnowledgeGraphService knowledgeGraphService;

    @Autowired
    private UserRepository userRepository;

    /**
     * 根据用户ID获取User对象
     * 微服务架构中，网关已验证JWT并注入X-User-Id头
     * @param userId 用户ID（从请求头获取）
     * @return User对象
     */
    private User getUserFromHeader(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在，ID: " + userId));
    }

    /**
     * 获取当前用户的知识图谱数据
     * GET /api/v1/note/graph
     * 
     * 返回数据结构：
     * {
     *   "nodes": [
     *     { "id": "note_1", "type": "note", "label": "标题", "content": "内容", "color": "#xxx", "size": 8 },
     *     { "id": "label_1", "type": "label", "label": "标签名", "color": "#xxx", "size": 8 }
     *   ],
     *   "links": [
     *     { "source": "note_1", "target": "note_2", "type": "shared_labels", "weight": 2, "label": "2 个共同标签" },
     *     { "source": "note_1", "target": "label_1", "type": "has_label", "weight": 1 }
     *   ],
     *   "totalNotes": 10,
     *   "totalLabels": 5
     * }
     */
    @GetMapping
    @SentinelResource(value = "knowledge-graph", blockHandler = "getKnowledgeGraphBlockHandler")
    public ResponseEntity<SuccessResponse> getKnowledgeGraph(
            @RequestHeader("X-User-Id") Long userId) {
        User user = getUserFromHeader(userId);
        Map<String, Object> graphData = knowledgeGraphService.generateKnowledgeGraph(user);
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "知识图谱数据获取成功", graphData));
    }

    // ==================== Sentinel blockHandler ====================

    public ResponseEntity<SuccessResponse> getKnowledgeGraphBlockHandler(Long userId, BlockException ex) {
        log.warn("[Sentinel] getKnowledgeGraph 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(new SuccessResponse(HttpStatus.TOO_MANY_REQUESTS.value(), "系统繁忙，请稍后重试", null));
    }
}
