package com.notepartner.entities;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.notepartner.enums.UserRole;
import com.notepartner.utility.Utils.Status;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.Getter;
import lombok.Setter;

@Entity
// 索引说明：
// - idx_users_fullname：full_name 模糊查询索引，改由 sql/init_all.sql 创建
//   （统一在 SQL 脚本管理索引，避免 JPA @Index 与 MySQL 前缀索引语法不兼容的问题）
@Table(name = "users")
@Getter
@Setter
@Data
@AllArgsConstructor
public class User implements UserDetails {

	private static final long serialVersionUID = 1L;

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(nullable = false)
	private Long id;

	@Column(nullable = false)
	private String fullName;

	@Column(unique = true, length = 100, nullable = false)
	private String email;

	@Column(nullable = false)
	@JsonIgnore
	private String password;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", columnDefinition = "VARCHAR(20)")
	private Status status;

	@Column(name = "role", nullable = false, columnDefinition = "INT DEFAULT 3")
	private Integer role = UserRole.USER.getValue();

	@CreationTimestamp
	@Column(updatable = false, name = "created_at")
	private LocalDateTime createdAt;

	@UpdateTimestamp
	@Column(name = "updated_at")
	private LocalDateTime updatedAt;

	// specificNoteList：用户的个性化笔记视图，LAZY + 保留 ALL（owner 端，需要级联）
	@JsonIgnore
	@OneToMany(mappedBy = "user", fetch = FetchType.LAZY, cascade = { CascadeType.ALL }, orphanRemoval = true)
	private List<SpecificNote> specificNoteList;

	// noteList：协作者关系，LAZY + 移除 REMOVE（避免删除用户时删除笔记）
	@JsonIgnore
	@ManyToMany(fetch = FetchType.LAZY, cascade = { CascadeType.PERSIST, CascadeType.MERGE })
	@JoinTable(name = "note_collaborator", joinColumns = { @JoinColumn(name = "user_id") }, inverseJoinColumns = {
			@JoinColumn(name = "note_id") })
	private List<Note> noteList;

	// labelSet：用户的标签，LAZY + 保留 REMOVE
	@JsonIgnore
	@OneToMany(mappedBy = "user", fetch = FetchType.LAZY, cascade = { CascadeType.REMOVE }, orphanRemoval = true)
	private Set<Label> labelSet;

	// updatedByNoteList：LAZY + 移除 REMOVE（关键：避免删除用户时删除笔记）
	@JsonIgnore
	@OneToMany(mappedBy = "updatedBy", fetch = FetchType.LAZY)
	private List<Note> updatedByNoteList;

	// createdByNoteList：LAZY + 移除 REMOVE（关键：避免删除用户时删除笔记）
	@JsonIgnore
	@OneToMany(mappedBy = "createdBy", fetch = FetchType.LAZY)
	private List<Note> createdByNoteList;

	private String profilePicture;

	@Column(nullable = false, columnDefinition = "BOOLEAN DEFAULT FALSE")
	private boolean deleted = false;

	@Column(nullable = false, length = 50)
	private String username = "";

	@jakarta.persistence.PrePersist
	@jakarta.persistence.PreUpdate
	public void prePersist() {
		if (username == null || username.isEmpty()) {
			username = email != null ? email : "";
		}
	}

	public LocalDateTime getCreatedAt() {
		return createdAt;
	}

	public void setCreatedAt(LocalDateTime createdAt) {
		this.createdAt = createdAt;
	}

	public LocalDateTime getUpdatedAt() {
		return updatedAt;
	}

	public void setUpdatedAt(LocalDateTime updatedAt) {
		this.updatedAt = updatedAt;
	}

	public String getProfilePicture() {
		return profilePicture;
	}

	public void setProfilePicture(String profilePicture) {
		this.profilePicture = profilePicture;
	}

	@JsonIgnore
	@Override
	public Collection<? extends GrantedAuthority> getAuthorities() {
		return List.of(getUserRole());
	}

	// Jackson 反序列化需要 setter，即使 authorities 是派生属性
	// 当 Redis 缓存使用 activateDefaultTyping 时，Jackson 必须能反序列化所有序列化的属性
	@JsonIgnore
	public void setAuthorities(Collection<? extends GrantedAuthority> authorities) {
		// authorities 由 role 派生，反序列化时忽略
	}

	@JsonIgnore
	@Override
	public String getUsername() {
		return email;
	}

	@JsonIgnore
	@Override
	public boolean isAccountNonExpired() {
		return true;
	}

	@JsonIgnore
	@Override
	public boolean isAccountNonLocked() {
		return true;
	}

	@JsonIgnore
	@Override
	public boolean isCredentialsNonExpired() {
		return true;
	}

	@JsonIgnore
	@Override
	public boolean isEnabled() {
		// 修复 BUG-BE-03：根据 status 字段判断账号是否启用，
		// 防止 INACTIVE 状态的用户仍然能通过 Spring Security 认证
		return status == Status.ACTIVE;
	}

	@JsonIgnore
	@Override
	public String getPassword() {
		return password;
	}

	public String getFullName() {
		return fullName;
	}

	public User setFullName(String fullName) {
		this.fullName = fullName;
		return this;
	}

	public String getEmail() {
		return email;
	}

	public User setEmail(String email) {
		this.email = email;
		return this;
	}

	public User setPassword(String password) {
		this.password = password;
		return this;
	}

	public User() {
		super();
	}

	public Status getStatus() {
		return status;
	}

	public User setStatus(Status status) {
		this.status = status;
		return this;
	}

	@Override
	public int hashCode() {
		return Objects.hash(email);
	}

	@Override
	public boolean equals(Object obj) {
		if (this == obj)
			return true;
		if (obj == null || !(obj instanceof User))
			return false;
		User other = (User) obj;
		return Objects.equals(email, other.email);
	}

	public static long getSerialversionuid() {
		return serialVersionUID;
	}

	@JsonIgnore
	public UserRole getUserRole() {
		return UserRole.fromValue(role);
	}

	public Integer getRole() {
		return role;
	}

	public User setRole(Integer role) {
		this.role = role;
		return this;
	}

	@JsonIgnore
	public void setUserRole(UserRole role) {
		this.role = role.getValue();
	}

	@JsonIgnore
	public boolean isAdmin() {
		return role == UserRole.SUPER_ADMIN.getValue() || role == UserRole.ADMIN.getValue();
	}

	@JsonIgnore
	public boolean isSuperAdmin() {
		return role == UserRole.SUPER_ADMIN.getValue();
	}

}
