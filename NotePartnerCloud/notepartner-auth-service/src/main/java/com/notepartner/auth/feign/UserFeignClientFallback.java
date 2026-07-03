package com.notepartner.auth.feign;

import com.notepartner.common.result.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * User Feign 客户端降级处理
 * 当 user-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class UserFeignClientFallback implements UserFeignClient {

    @Override
    public R<?> getUserByEmail(String email) {
        log.warn("调用 user-service 失败，触发降级，email: {}", email);
        // 降级返回失败结果
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<?> verifyPassword(String email, String password) {
        log.warn("调用 user-service 失败，触发降级，email: {}", email);
        // 降级返回失败结果
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<?> updatePassword(String email, String newPassword) {
        log.warn("调用 user-service 失败，触发降级，email: {}", email);
        // 降级返回失败结果
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<?> createUser(Map<String, Object> userInfo) {
        log.warn("调用 user-service 失败，触发降级，userInfo: {}", userInfo);
        // 降级返回失败结果
        return R.fail("用户服务暂时不可用");
    }
}