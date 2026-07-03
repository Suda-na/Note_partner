package com.notepartner.note.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.notepartner.note.dto.SuccessResponse;
import com.notepartner.note.repository.UserRepository;
import com.notepartner.note.exceptions.users.UserNotFoundException;

/**
 * 用户笔记统计控制器
 * 供其他微服务通过Feign调用
 */
@RestController
@RequestMapping("${app.api.prefix}/note")
public class UserNoteController {

    private final UserRepository userRepository;

    public UserNoteController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * 获取用户的笔记数量
     * 供user-service通过Feign调用
     */
    @GetMapping("/count")
    public ResponseEntity<SuccessResponse> countByUserId(@RequestParam("userId") Long userId) {
        // 验证用户是否存在
        userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在，ID: " + userId));
        long count = userRepository.countNotesByUserId(userId);
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "获取笔记数量成功", count));
    }
}