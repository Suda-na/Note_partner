package com.notepartner.configuration;

import java.io.IOException;

import com.notepartner.entities.User;
import com.notepartner.exceptions.auth.TokenExpiredException;
import com.notepartner.exceptions.auth.TokenMissingOrInvalidException;
import com.notepartner.exceptions.users.UserNotFoundException;
import com.notepartner.repositories.UserRepository;
import com.notepartner.utility.Utils;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import com.notepartner.services.JwtAuthenticationService;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final HandlerExceptionResolver handlerExceptionResolver;
    private final JwtAuthenticationService jwtService;
    private final UserDetailsService userDetailsService;

    @Value("${app.api.prefix}")
    private String uriPrefix;
    private RequestMatcher skipMatcher;

    @Autowired
    private UserRepository userRepository;

    public JwtAuthenticationFilter(HandlerExceptionResolver handlerExceptionResolver,
                                   JwtAuthenticationService jwtService, UserDetailsService userDetailsService) {
        this.handlerExceptionResolver = handlerExceptionResolver;
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
    }

    public static final String ADMIN_LOGIN_URI = "/auth/admin/login";

    public static final String REFRESH_TOKEN_URI = "/auth/refresh-token";

    @PostConstruct
    public void init() {
        skipMatcher = new OrRequestMatcher(
                new AntPathRequestMatcher(uriPrefix + Utils.REGISTER_URI),
                new AntPathRequestMatcher(uriPrefix + Utils.FORGOT_URI),
                new AntPathRequestMatcher(uriPrefix + "/auth/verify-otp"),
                new AntPathRequestMatcher(uriPrefix + "/auth/reset-password"),
                new AntPathRequestMatcher(uriPrefix + "/auth/send-register-code"),
                new AntPathRequestMatcher(uriPrefix + Utils.LOGIN_URI),
                new AntPathRequestMatcher(uriPrefix + ADMIN_LOGIN_URI),
                new AntPathRequestMatcher(uriPrefix + "/auth/admin/signup"),
                new AntPathRequestMatcher(uriPrefix + REFRESH_TOKEN_URI),
                new AntPathRequestMatcher(uriPrefix + "/health"),
                new AntPathRequestMatcher(uriPrefix + "/health/**"),
                new AntPathRequestMatcher("/ws/**")
        );
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) throws ServletException {
        return skipMatcher.matches(request);
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request, @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain) throws ServletException, IOException {
        try {
            if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
                filterChain.doFilter(request, response);
                return;
            }
            Cookie[] cookiesArray = request.getCookies();
            String accessTokenString = null;
            String refreshTokenString = null;
            if (cookiesArray != null) {
                // 修复 BUG: 循环中只收集 token 值，不在循环内抛异常，
                // 避免找到 access_token 但 value 为空时提前中断导致后续 cookie（如 refresh_token）无法读取
                for (Cookie cookie : cookiesArray) {
                    if (Utils.TokenType.ACCESS_TOKEN.getValue().equals(cookie.getName())) {
                        accessTokenString = cookie.getValue();
                    } else if (Utils.TokenType.REFRESH_TOKEN.getValue().equals(cookie.getName())) {
                        refreshTokenString = cookie.getValue();
                    }
                }
                // 将空字符串视为 null
                if (accessTokenString != null && accessTokenString.isBlank()) {
                    accessTokenString = null;
                }
                if (refreshTokenString != null && refreshTokenString.isBlank()) {
                    refreshTokenString = null;
                }
                // cookies 存在但未找到 accessToken 和 refreshToken，说明认证 cookie 未被浏览器发送
                // （常见原因：Secure cookie 在 HTTP 环境下不会被浏览器发送）
                if (accessTokenString == null && refreshTokenString == null) {
                    throw new TokenMissingOrInvalidException("Authentication cookies not found in request");
                }
            } else {
                throw new TokenMissingOrInvalidException("Cookies are missing from the request");
            }
            // 遍历结束后验证 token 有效性
            if (accessTokenString != null) {
                if (!jwtService.isAccessToken(accessTokenString)) {
                    throw new TokenMissingOrInvalidException("Access token is Invalid!");
                } else if (jwtService.isTokenExpired(accessTokenString)) {
                    throw new TokenExpiredException("Access token has expired!");
                }
            }
            if (accessTokenString != null) {
                String userEmail = jwtService.extractUsername(accessTokenString);
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                if (userEmail != null && authentication == null) {
                    UserDetails userDetails = this.userDetailsService.loadUserByUsername(userEmail);
                    if (jwtService.isTokenValid(accessTokenString, userDetails)) {
                        UsernamePasswordAuthenticationToken authToken =
                                new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                        authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(authToken);
                    }
                }
            }
            filterChain.doFilter(request, response);
        } catch (Exception exception) {
            handlerExceptionResolver.resolveException(request, response, null, exception);
        }
    }

    public User getUserFromJwt(String jwt) {
        final String userEmail = jwtService.extractUsername(jwt);
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new UserNotFoundException("User not found with email: " + userEmail));
        return user;
    }


}
