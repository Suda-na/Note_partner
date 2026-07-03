package com.notepartner.ai.feign;

import com.notepartner.ai.dto.KeywordRuleDTO;
import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.List;

@FeignClient(
        name = "notepartner-admin-service",
        contextId = "adminKeywordRuleClient",
        fallbackFactory = AdminKeywordRuleFeignClientFallbackFactory.class
)
public interface AdminKeywordRuleFeignClient {

    @GetMapping("/api/v1/admin/keyword-rules/enabled")
    R<List<KeywordRuleDTO>> getEnabledKeywordRules();
}
