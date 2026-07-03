package com.notepartner.ai.feign;

import com.notepartner.ai.dto.KeywordRuleDTO;
import com.notepartner.common.result.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cloud.openfeign.FallbackFactory;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * AdminKeywordRule Feign 客户端降级工厂
 * 捕获 Feign 调用失败的实际原因，便于排查。
 */
@Slf4j
@Component
public class AdminKeywordRuleFeignClientFallbackFactory implements FallbackFactory<AdminKeywordRuleFeignClient> {

    @Override
    public AdminKeywordRuleFeignClient create(Throwable cause) {
        log.warn("调用 admin-service(keyword-rules) 触发降级: {}", cause == null ? "unknown" : cause.toString());

        return new AdminKeywordRuleFeignClient() {
            @Override
            public R<List<KeywordRuleDTO>> getEnabledKeywordRules() {
                return R.ok(List.of());
            }
        };
    }
}
