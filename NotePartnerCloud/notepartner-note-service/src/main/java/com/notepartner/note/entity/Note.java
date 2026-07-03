package com.notepartner.note.entity;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Lob;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

@Entity
// 索引说明：
// - index_note_created_updated：复合索引，由 JPA 自动创建（字段短，不超限）
// - idx_note_title：title 为 VARCHAR(1000)，utf8mb4 完整索引需 4000 字节 > 3072 上限
//   JPA @Index 不支持前缀长度语法（MySQL 特有），故移除注解，改由 sql/init_all.sql 创建前缀索引 idx_note_title (title(255))
@Table(name = "note", indexes = {
		@Index(name = "index_note_created_updated", columnList = "createdAt, updatedAt") })
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class Note extends CommonFields {

	@Column(name = "title", length = 1000)
	private String title;

	@Column(name = "is_trashed")
	private boolean isTrashed;

	@Column(name = "trashed_at")
	private LocalDateTime trashedAt;

	@Column(name = "is_archived")
	private boolean isArchived;

	@Column(name = "archived_at")
	private LocalDateTime archivedAt;

	@Column(name = "content", columnDefinition = "LONGTEXT")
	@Lob
	private String content;

	// images：LAZY（列表场景不需要）
	@ElementCollection(fetch = FetchType.LAZY)
	@CollectionTable(name = "note_images", joinColumns = @JoinColumn(name = "note_id"))
	@Column(name = "images", length = 1000)
	private List<String> images;

	// collaboratorIds：存储协作者用户ID列表（微服务架构下不直接关联User实体）
	@ElementCollection(fetch = FetchType.LAZY)
	@CollectionTable(name = "note_collaborator", joinColumns = @JoinColumn(name = "note_id"))
	@Column(name = "user_id")
	private List<Long> collaboratorIds;

	// specificNoteList：LAZY + 保留 ALL（owner 端，删除笔记时级联删除 SpecificNote）
	@JsonIgnore
	@OneToMany(mappedBy = "commonNote", cascade = CascadeType.ALL, fetch = FetchType.LAZY, orphanRemoval = true)
	private List<SpecificNote> specificNoteList;

	// listItems：LAZY + 保留 ALL（owner 端，删除笔记时级联删除待办事项）
	@JsonIgnore
	@OneToMany(mappedBy = "commonNote", cascade = CascadeType.ALL, fetch = FetchType.LAZY, orphanRemoval = true)
	private List<ListItems> listItems;

	@Column(name = "updated_by_id")
	private Long updatedById;

	@Column(name = "created_by_id")
	private Long createdById;

	@Builder.Default
	@Column(name = "review_status", length = 20)
	private String reviewStatus = "pending";

	@Column(name = "folder_id")
	private Long folderId;

	@Override
	public int hashCode() {
		return getId() != null ? Objects.hash(getId()) : super.hashCode();
	}

	@Override
	public boolean equals(Object obj) {
		if (this == obj)
			return true;
		if (obj == null || getClass() != obj.getClass())
			return false;
		Note other = (Note) obj;
		if (getId() == null || other.getId() == null)
			return false;
		return Objects.equals(getId(), other.getId());
	}

}

