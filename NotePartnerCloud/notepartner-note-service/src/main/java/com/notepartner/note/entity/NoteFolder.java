package com.notepartner.note.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

@Entity
@Table(name = "note_folder", indexes = {
		@Index(name = "idx_folder_user_parent", columnList = "user_id, parent_id"),
		@Index(name = "idx_folder_user_sort", columnList = "user_id, sort_order") })
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class NoteFolder extends CommonFields {

	@Column(name = "name", nullable = false, length = 255)
	private String name;

	@Column(name = "parent_id")
	private Long parentId;

	@Column(name = "user_id", nullable = false)
	private Long userId;

	@Column(name = "sort_order")
	private Integer sortOrder = 0;

}
