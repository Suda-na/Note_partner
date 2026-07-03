package com.notepartner.note.enums;

public enum Permission {
    READ_ONLY, EDIT;

    public static Permission findByName(String name) {
        for (Permission p : values()) {
            if (p.name().equalsIgnoreCase(name)) {
                return p;
            }
        }
        return EDIT; // 默认为可编辑
    }
}

