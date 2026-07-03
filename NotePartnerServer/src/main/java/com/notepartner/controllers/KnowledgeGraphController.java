package com.notepartner.controllers;

import com.notepartner.entities.User;
import com.notepartner.common.result.R;
import com.notepartner.services.KnowledgeGraphService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 知识图谱控制器
 * 提供知识图谱数据查询接口
 */
@RestController
@RequestMapping("${app.api.prefix}/note/graph")
public class KnowledgeGraphController {

    @Autowired
    private KnowledgeGraphService knowledgeGraphService;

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
    public ResponseEntity<R<Map<String, Object>>> getKnowledgeGraph(
            @AuthenticationPrincipal User user) {
        Map<String, Object> graphData = knowledgeGraphService.generateKnowledgeGraph(user);
        return ResponseEntity.ok().body(R.ok(graphData, "知识图谱数据获取成功"));
    }
}