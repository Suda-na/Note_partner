package com.notepartner.note.utility;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
public class Utils {

    private static final String ERR_STRING_FORMAT = "Error in formating string, possibly due to mismatched number of placeholders and objects";

    public static final String LOGIN_URI = "/auth/login";

    public static final String REGISTER_URI = "/auth/signup";

    public static final String FORGOT_URI = "/auth/forgot";

    public enum Role {
        OWNER, COLLABORATOR;

        public static Role findByName(String name) {
            for (Role role : values()) {
                if (role.name().equalsIgnoreCase(name)) {
                    return role;
                }
            }
            return null;
        }
    }

    public enum Status {
        ACTIVE, INACTIVE, PENDING, REJECTED;

        public static Status findByName(String name) {
            for (Status status : values()) {
                if (status.name().equalsIgnoreCase(name)) {
                    return status;
                }
            }
            return null;
        }

        /**
         * 检查用户是否可以登录
         */
        public boolean canLogin() {
            return this == ACTIVE;
        }

        /**
         * 检查用户是否需要审批
         */
        public boolean isPending() {
            return this == PENDING;
        }

        /**
         * 检查用户是否被拒绝
         */
        public boolean isRejected() {
            return this == REJECTED;
        }
    }

    public enum TokenType {
        ACCESS_TOKEN("accessToken"), REFRESH_TOKEN("refreshToken");

        private final String value;

        TokenType(String value) {
            this.value = value;
        }

        public String getValue() {
            return value;
        }
    }

    public static String formatSafe(String format, Object... args) {
        try {
            return String.format(format, args);
        } catch (Exception ex) {
            log.error(ERR_STRING_FORMAT, ex);
        }
        return null;
    }

}

