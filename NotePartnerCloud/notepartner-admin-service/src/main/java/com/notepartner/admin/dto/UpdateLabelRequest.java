package com.notepartner.admin.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdateLabelRequest {
    private String name;
    private String importance; // "important" or "normal"
    private Boolean isImportant;
}
