package com.notepartner.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.entities.NoteFolder;

@Repository
public interface NoteFolderRepository extends JpaRepository<NoteFolder, Long> {

    /**
     * 按用户ID查询所有文件夹（按sortOrder排序）
     */
    List<NoteFolder> findByUserIdOrderBySortOrderAsc(Long userId);

    /**
     * 按父文件夹ID查询子文件夹
     */
    List<NoteFolder> findByParentIdOrderBySortOrderAsc(Long parentId);

    /**
     * 按用户ID和父文件夹ID查询子文件夹
     */
    List<NoteFolder> findByUserIdAndParentIdOrderBySortOrderAsc(Long userId, Long parentId);

    /**
     * 查询用户根文件夹（parentId为null）
     */
    List<NoteFolder> findByUserIdAndParentIdIsNullOrderBySortOrderAsc(Long userId);

    /**
     * 检查文件夹名称是否在同一层级重复
     */
    boolean existsByUserIdAndNameAndParentId(Long userId, String name, Long parentId);

    /**
     * 检查文件夹名称是否在同一层级重复（排除自身）
     */
    @Query("SELECT COUNT(nf) > 0 FROM NoteFolder nf WHERE nf.user.id = :userId AND nf.name = :name AND nf.parentId = :parentId AND nf.id <> :excludeId")
    boolean existsByUserIdAndNameAndParentIdExcluding(@Param("userId") Long userId, 
                                                       @Param("name") String name, 
                                                       @Param("parentId") Long parentId, 
                                                       @Param("excludeId") Long excludeId);

    /**
     * 统计用户文件夹数量
     */
    long countByUserId(Long userId);

    /**
     * 查询指定文件夹下的所有子文件夹ID（用于递归删除）
     */
    @Query("SELECT nf.id FROM NoteFolder nf WHERE nf.parentId = :parentId")
    List<Long> findChildIdsByParentId(@Param("parentId") Long parentId);
}
