package com.notepartner.label.entity;

import java.util.Objects;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "label", indexes = { @Index(name = "index_user_labelName", columnList = "user_id,label_name") })
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class Label extends CommonFields {

	@Column(name = "label_name")
	private String labelName;

	@Column(name = "is_important")
	@JsonProperty(value = "isImportant")
	private boolean isImportant;

	// 微服务隔离：使用 userId 字段替代 @ManyToOne User 关联
	@Column(name = "user_id", nullable = false)
	private Long userId;

	// 注意：noteList 关联在微服务架构中通过 Feign 调用 note-service 获取
	// 不再使用 @ManyToMany mappedBy 关联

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