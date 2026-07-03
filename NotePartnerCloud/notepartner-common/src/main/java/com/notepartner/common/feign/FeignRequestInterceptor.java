package com.notepartner.common.feign;

import feign.RequestInterceptor;
import feign.RequestTemplate;
import io.seata.core.context.RootContext;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.Enumeration;

/**
 * Feign请求拦截器：透传用户上下文Header 与 Seata 全局事务 XID
 * 
 * 网关解析JWT后，将用户信息通过X-User-* Header传递给下游服务。
 * 当下游服务之间通过Feign互相调用时，需要透传这些Header，否则链路丢失用户上下文。
 * 
 * 透传的Header包括：
 * - X-User-Id：用户ID
 * - X-User-Email：用户邮箱
 * - X-User-Role：用户角色
 * - X-User-Username：用户名
 * - traceId：链路追踪ID
 * - TX_XID：Seata 全局事务 XID（在 @GlobalTransactional 跨服务调用时必需）
 */
@Component
public class FeignRequestInterceptor implements RequestInterceptor {

    @Override
    public void apply(RequestTemplate template) {
        // 1. 透传 Seata 全局事务 XID，确保下游服务加入同一全局事务
        String xid = RootContext.getXID();
        if (StringUtils.hasText(xid)) {
            template.header(RootContext.KEY_XID, xid);
        }

        // 2. 透传用户上下文相关 Header
        ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attrs == null) {
            return;
        }

        HttpServletRequest request = attrs.getRequest();
        Enumeration<String> headerNames = request.getHeaderNames();
        
        while (headerNames.hasMoreElements()) {
            String name = headerNames.nextElement();
            if (name.startsWith("X-User-") || name.equals("traceId")) {
                template.header(name, request.getHeader(name));
            }
        }
    }
}
