package com.notepartner.auth.repository;

import com.notepartner.auth.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * 用户Repository - JPA实现
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    /**
     * 根据邮箱查找用户（排除已删除）
     */
    @Query("SELECT u FROM User u WHERE u.email = :email AND u.deleted = 0")
    Optional<User> findByEmail(@Param("email") String email);

    /**
     * 根据全名查找用户（排除已删除）
     */
    @Query("SELECT u FROM User u WHERE u.fullName = :fullName AND u.deleted = 0")
    Optional<User> findByFullName(@Param("fullName") String fullName);

    /**
     * 根据邮箱或全名查找用户（排除已删除）
     */
    @Query("SELECT u FROM User u WHERE (u.email = :emailOrFullName OR u.fullName = :emailOrFullName) AND u.deleted = 0")
    Optional<User> findByEmailOrFullName(@Param("emailOrFullName") String emailOrFullName);

    /**
     * 检查全名是否存在（排除指定用户）
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.fullName = :fullName AND u.deleted = 0 AND u.id <> :excludeId")
    long countByFullNameAndIdNot(@Param("fullName") String fullName, @Param("excludeId") Long excludeId);

    /**
     * 检查邮箱是否存在（排除指定用户）
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.email = :email AND u.deleted = 0 AND u.id <> :excludeId")
    long countByEmailAndIdNot(@Param("email") String email, @Param("excludeId") Long excludeId);

    /**
     * 检查手机号是否存在（排除指定用户）
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.phone = :phone AND u.deleted = 0 AND u.id <> :excludeId")
    long countByPhoneAndIdNot(@Param("phone") String phone, @Param("excludeId") Long excludeId);

    /**
     * 检查全名是否存在
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.fullName = :fullName AND u.deleted = 0")
    long countByFullName(@Param("fullName") String fullName);

    /**
     * 检查邮箱是否存在
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.email = :email AND u.deleted = 0")
    long countByEmail(@Param("email") String email);

    /**
     * 检查手机号是否存在
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.phone = :phone AND u.deleted = 0")
    long countByPhone(@Param("phone") String phone);

    /**
     * 根据角色统计用户数量
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.role = :role AND u.deleted = 0")
    long countByRole(@Param("role") Integer role);
}