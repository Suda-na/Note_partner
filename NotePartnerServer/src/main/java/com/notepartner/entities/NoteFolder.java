package com.notepartner.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

/**
 * 笔记文件夹实体
 * 支持多级嵌套（通过parentId自引用）
 * 文件夹是用户维度的组织方式
 */
@Entity
@Table(name = "note_folder", indexes = {
    @Index(name = "idx_nf_user", columnList = "user_id"),
    @Index(name = "idx_nf_parent", columnList = "parent_id")
})
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class NoteFolder extends CommonFields {

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "parent_id")
    private Long parentId;

    @Column(name = "sort_order")
    private Integer sortOrder;
}
