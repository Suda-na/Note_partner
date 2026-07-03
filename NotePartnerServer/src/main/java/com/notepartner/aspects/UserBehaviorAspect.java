package com.notepartner.aspects;

import java.util.UUID;

import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import com.notepartner.entities.User;
import com.notepartner.entities.UserBehavior;
import com.notepartner.repositories.UserBehaviorRepository;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Aspect
@Component
@RequiredArgsConstructor
@Slf4j
public class UserBehaviorAspect {

    private final UserBehaviorRepository behaviorRepository;

    @AfterReturning("execution(* com.notepartner.controllers.NoteController.*(..))")
    public void trackNoteBehavior(JoinPoint joinPoint) {
        trackBehavior(joinPoint, "note");
    }

    @AfterReturning("execution(* com.notepartner.controllers.LabelController.*(..))")
    public void trackLabelBehavior(JoinPoint joinPoint) {
        trackBehavior(joinPoint, "label");
    }

    @AfterReturning("execution(* com.notepartner.controllers.CollaborationController.*(..))")
    public void trackCollaborationBehavior(JoinPoint joinPoint) {
        trackBehavior(joinPoint, "collaboration");
    }

    private void trackBehavior(JoinPoint joinPoint, String targetType) {
        try {
            Long userId = getCurrentUserId();
            if (userId == null) return;

            HttpServletRequest request = getCurrentRequest();
            String sessionId = request != null ? request.getSession().getId() : UUID.randomUUID().toString();

            UserBehavior behavior = UserBehavior.builder()
                    .userId(userId)
                    .action(joinPoint.getSignature().getName())
                    .targetType(targetType)
                    .ipAddress(request != null ? getClientIp(request) : "unknown")
                    .userAgent(request != null ? request.getHeader("User-Agent") : "unknown")
                    .sessionId(sessionId)
                    .build();

            behaviorRepository.save(behavior);
        } catch (Exception e) {
            log.debug("记录用户行为失败: {}", e.getMessage());
        }
    }

    private Long getCurrentUserId() {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof User user) {
                return user.getId();
            }
        } catch (Exception e) {
            log.debug("获取当前用户ID失败: {}", e.getMessage());
        }
        return null;
    }

    private HttpServletRequest getCurrentRequest() {
        try {
            ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            return attrs != null ? attrs.getRequest() : null;
        } catch (Exception e) {
            return null;
        }
    }

    private String getClientIp(HttpServletRequest request) {
        String ip = request.getHeader("X-Forwarded-For");
        if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
            ip = request.getHeader("X-Real-IP");
        }
        if (ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip)) {
            ip = request.getRemoteAddr();
        }
        return ip;
    }
}
