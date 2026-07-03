package com.notepartner.user.feign;

import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "notepartner-note-service", path = "/api/v1/note", contextId = "noteClient", fallback = NoteFeignClientFallback.class)
public interface NoteFeignClient {

    @GetMapping("/count")
    R<Long> countByUserId(@RequestParam("userId") Long userId);
}