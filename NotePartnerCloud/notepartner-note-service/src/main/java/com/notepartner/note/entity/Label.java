package com.notepartner.note.entity;

import java.util.List;
import java.util.Objects;

import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "label", indexes = { @Index(name = "index_user_labelName", columnList = "userId,labelName") })
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class Label extends CommonFields {

	@Column(name = "label_name")
	private String labelName;

	@Column(name = "is_important")
	@JsonProperty(value = "isImportant")
	private boolean isImportant;

	// noteList：LAZY + 移除 REMOVE（关键：避免删除标签时删除笔记）
	@JsonIgnore
	@ManyToMany(mappedBy = "labelSet", fetch = FetchType.LAZY, cascade = { CascadeType.PERSIST, CascadeType.MERGE })
	private List<SpecificNote> noteList;

	// user：LAZY
	@JsonIgnore
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "user_id")
	private User user;

	// 注意：hashCode/equals 不能使用懒加载关联（user），
	// 否则 Hibernate 内部调用 hashCode() 时会触发 LazyInitializationException。
	// 使用 ID（与 Note 实体一致的模式）。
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
		Label other = (Label) obj;
		if (getId() == null || other.getId() == null)
			return false;
		return Objects.equals(getId(), other.getId());
	}

}

