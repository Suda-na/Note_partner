package com.notepartner.entities;

import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "keyword_rules")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
public class KeywordRule extends CommonFields {

    @Column(name = "rule_type", nullable = false, length = 50)
    private String ruleType;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(length = 500)
    private String description;

    @Column(name = "keywords", columnDefinition = "TEXT")
    private String keywords; // JSON array of keywords

    @Column(length = 50)
    private String color;

    @Column(nullable = false)
    @Builder.Default
    private Boolean enabled = true;

    @Column(name = "sort_order")
    @Builder.Default
    private Integer sortOrder = 0;
}