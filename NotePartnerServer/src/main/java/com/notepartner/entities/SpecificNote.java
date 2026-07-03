package com.notepartner.entities;

import java.time.LocalDateTime;
import java.util.Set;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.notepartner.enums.Permission;
import com.notepartner.utility.Utils.Role;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

@Entity
// 步骤 9.2：为常用查询添加复合索引（用户笔记列表、回收站、归档、提醒）
@Table(name = "specific_note", indexes = {
		@Index(name = "index_user", columnList = "userId"),
		@Index(name = "index_common_note", columnList = "commonNoteId"),
		@Index(name = "idx_sn_user_trashed", columnList = "user_id, is_trashed"),
		@Index(name = "idx_sn_user_archived", columnList = "user_id, is_archived"),
		@Index(name = "idx_sn_user_reminder", columnList = "user_id, reminder") })
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class SpecificNote extends CommonFields {

	@Column(name = "color")
	private String color;

	@Column(name = "is_pinned")
	@JsonProperty(value = "isPinned")
	private boolean isPinned;

	@Column(name = "is_archived")
	@JsonProperty(value = "isArchived")
	private boolean isArchived;

	@Column(name = "is_trashed")
	@JsonProperty(value = "isTrashed")
	private boolean isTrashed;

	@Column(name = "reminder")
	private LocalDateTime reminder;

	@Column(name = "folder_id")
	private Long folderId;

	@Enumerated(EnumType.STRING)
	@Column(name = "role", columnDefinition = "VARCHAR(20)")
	private Role role;

	@Enumerated(EnumType.STRING)
	@Column(name = "permission", columnDefinition = "VARCHAR(20) DEFAULT 'EDIT'")
	private Permission permission;

	// user：LAZY
	@JsonIgnore
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "user_id")
	private User user;

	// labelSet：LAZY + 移除 REMOVE（避免删除 SpecificNote 时删除标签）
	@JsonIgnore
	@ManyToMany(fetch = FetchType.LAZY, cascade = { CascadeType.PERSIST, CascadeType.MERGE })
	@JoinTable(name = "note_label", joinColumns = { @JoinColumn(name = "note_id") }, inverseJoinColumns = {
			@JoinColumn(name = "label_id") })
	private Set<Label> labelSet;

	// commonNote：LAZY
	@JsonIgnore
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "common_note_id")
	private Note commonNote;

}
