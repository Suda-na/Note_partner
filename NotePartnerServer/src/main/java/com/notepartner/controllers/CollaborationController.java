package com.notepartner.controllers;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

/**
 * 实时协作编辑控制器
 * 处理 WebSocket 消息，实现多人同时编辑同一笔记
 */
@Controller
@RequiredArgsConstructor
@Slf4j
public class CollaborationController {

    /**
     * 处理笔记编辑操作
     * 客户端发送编辑操作到 /app/note/{noteId}/edit
     * 服务器广播到 /topic/note/{noteId}
     */
    @MessageMapping("/note/{noteId}/edit")
    @SendTo("/topic/note/{noteId}")
    public Map<String, Object> handleEdit(
            @DestinationVariable String noteId,
            @Payload Map<String, Object> msg) {
        log.debug("收到笔记编辑消息: noteId={}, msg={}", noteId, msg);
        
        Map<String, Object> response = new HashMap<>(msg);
        response.put("timestamp", LocalDateTime.now().toString());
        response.put("noteId", noteId);
        
        return response;
    }

    /**
     * 处理用户加入笔记编辑
     * 客户端发送加入请求到 /app/note/{noteId}/join
     * 服务器广播到 /topic/note/{noteId}/presence
     */
    @MessageMapping("/note/{noteId}/join")
    @SendTo("/topic/note/{noteId}/presence")
    public Map<String, Object> handleJoin(
            @DestinationVariable String noteId,
            @Payload Map<String, Object> msg) {
        log.debug("用户加入笔记编辑: noteId={}, userId={}", noteId, msg.get("userId"));
        
        Map<String, Object> response = new HashMap<>();
        response.put("type", "join");
        response.put("noteId", noteId);
        response.put("userId", msg.get("userId"));
        response.put("username", msg.get("username"));
        response.put("profilePicture", msg.get("profilePicture"));
        response.put("timestamp", LocalDateTime.now().toString());
        
        return response;
    }

    /**
     * 处理用户离开笔记编辑
     * 客户端发送离开请求到 /app/note/{noteId}/leave
     * 服务器广播到 /topic/note/{noteId}/presence
     */
    @MessageMapping("/note/{noteId}/leave")
    @SendTo("/topic/note/{noteId}/presence")
    public Map<String, Object> handleLeave(
            @DestinationVariable String noteId,
            @Payload Map<String, Object> msg) {
        log.debug("用户离开笔记编辑: noteId={}, userId={}", noteId, msg.get("userId"));
        
        Map<String, Object> response = new HashMap<>();
        response.put("type", "leave");
        response.put("noteId", noteId);
        response.put("userId", msg.get("userId"));
        response.put("username", msg.get("username"));
        response.put("profilePicture", msg.get("profilePicture"));
        response.put("timestamp", LocalDateTime.now().toString());
        
        return response;
    }

    /**
     * 处理光标位置更新
     * 客户端发送光标位置到 /app/note/{noteId}/cursor
     * 服务器广播到 /topic/note/{noteId}/cursors
     */
    @MessageMapping("/note/{noteId}/cursor")
    @SendTo("/topic/note/{noteId}/cursors")
    public Map<String, Object> handleCursor(
            @DestinationVariable String noteId,
            @Payload Map<String, Object> msg) {
        Map<String, Object> response = new HashMap<>();
        response.put("type", "cursor");
        response.put("noteId", noteId);
        response.put("userId", msg.get("userId"));
        response.put("username", msg.get("username"));
        response.put("position", msg.get("position"));
        response.put("timestamp", LocalDateTime.now().toString());
        
        return response;
    }
}
