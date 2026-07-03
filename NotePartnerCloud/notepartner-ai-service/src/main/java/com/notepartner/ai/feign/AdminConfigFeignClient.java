package com.notepartner.ai.feign;

import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@FeignClient(name = "notepartner-admin-service", contextId = "adminConfigClient", fallbackFactory = AdminConfigFeignClientFallbackFactory.class)
public interface AdminConfigFeignClient {

    @GetMapping("/api/v1/admin/config/{configKey}")
    R<Map<String, Object>> getConfigValue(@PathVariable("configKey") String configKey);

    @GetMapping("/api/v1/admin/config")
    R<Map<String, Object>> getAllConfigs();
}