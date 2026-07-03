package com.notepartner.services;

import java.util.*;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.notepartner.dto.NoteListDto;
import com.notepartner.entities.NoteFolder;
import com.notepartner.entities.SpecificNote;
import com.notepartner.entities.User;
import com.notepartner.repositories.NoteFolderRepository;
import com.notepartner.repositories.SpecificNoteRepository;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class FolderService {

    @Autowired
    private NoteFolderRepository noteFolderRepository;

    @Autowired
    private SpecificNoteRepository specificNoteRepository;

    @Autowired
    private NoteService noteService;

    /**
     * 获取用户的文件夹树形结构
     */
    public List<Map<String, Object>> getFolderTree(User user) {
        List<NoteFolder> allFolders = noteFolderRepository.findByUserIdOrderBySortOrderAsc(user.getId());
        return buildTree(allFolders, null);
    }

    /**
     * 创建文件夹
     */
    @Transactional
    public Map<String, Object> createFolder(User user, String name, Long parentId, Integer sortOrder) {
        // 验证名称
        if (name == null || name.trim().isEmpty()) {
            throw new IllegalArgumentException("文件夹名称不能为空");
        }
        if (name.length() > 100) {
            throw new IllegalArgumentException("文件夹名称不能超过100个字符");
        }

        // 验证父文件夹
        if (parentId != null) {
            NoteFolder parent = noteFolderRepository.findById(parentId)
                .orElseThrow(() -> new IllegalArgumentException("父文件夹不存在"));
            if (!parent.getUser().getId().equals(user.getId())) {
                throw new IllegalArgumentException("无权访问该父文件夹");
            }
        }

        // 检查同级重名
        if (noteFolderRepository.existsByUserIdAndNameAndParentId(user.getId(), name.trim(), parentId)) {
            throw new IllegalArgumentException("同级目录下已存在同名文件夹");
        }

        // 如果未指定排序，放在最后
        if (sortOrder == null) {
            List<NoteFolder> siblings = parentId == null 
                ? noteFolderRepository.findByUserIdAndParentIdIsNullOrderBySortOrderAsc(user.getId())
                : noteFolderRepository.findByUserIdAndParentIdOrderBySortOrderAsc(user.getId(), parentId);
            sortOrder = siblings.isEmpty() ? 0 : siblings.get(siblings.size() - 1).getSortOrder() + 1;
        }

        NoteFolder folder = NoteFolder.builder()
            .name(name.trim())
            .user(user)
            .parentId(parentId)
            .sortOrder(sortOrder)
            .build();

        folder = noteFolderRepository.save(folder);
        return toFolderMap(folder);
    }

    /**
     * 更新文件夹
     */
    @Transactional
    public Map<String, Object> updateFolder(User user, Long folderId, String name, Integer sortOrder) {
        NoteFolder folder = noteFolderRepository.findById(folderId)
            .orElseThrow(() -> new IllegalArgumentException("文件夹不存在"));

        if (!folder.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("无权修改该文件夹");
        }

        if (name != null && !name.trim().isEmpty()) {
            if (name.length() > 100) {
                throw new IllegalArgumentException("文件夹名称不能超过100个字符");
            }
            // 检查同级重名（排除自身）
            if (noteFolderRepository.existsByUserIdAndNameAndParentIdExcluding(
                    user.getId(), name.trim(), folder.getParentId(), folderId)) {
                throw new IllegalArgumentException("同级目录下已存在同名文件夹");
            }
            folder.setName(name.trim());
        }

        if (sortOrder != null) {
            folder.setSortOrder(sortOrder);
        }

        folder = noteFolderRepository.save(folder);
        return toFolderMap(folder);
    }

    /**
     * 删除文件夹（递归删除子文件夹，关联笔记的folderId置为null）
     */
    @Transactional
    public void deleteFolder(User user, Long folderId) {
        NoteFolder folder = noteFolderRepository.findById(folderId)
            .orElseThrow(() -> new IllegalArgumentException("文件夹不存在"));

        if (!folder.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("无权删除该文件夹");
        }

        // 递归收集所有要删除的文件夹ID
        Set<Long> folderIdsToDelete = new HashSet<>();
        collectFolderIds(folderId, folderIdsToDelete);

        // 将所有关联笔记的folderId置为null
        for (Long fid : folderIdsToDelete) {
            specificNoteRepository.clearFolderIdByFolderId(fid);
        }

        // 删除所有文件夹
        noteFolderRepository.deleteAllById(folderIdsToDelete);
    }

    /**
     * 移动文件夹
     */
    @Transactional
    public Map<String, Object> moveFolder(User user, Long folderId, Long newParentId, Integer newSortOrder) {
        NoteFolder folder = noteFolderRepository.findById(folderId)
            .orElseThrow(() -> new IllegalArgumentException("文件夹不存在"));

        if (!folder.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("无权移动该文件夹");
        }

        // 验证新父文件夹
        if (newParentId != null) {
            if (newParentId.equals(folderId)) {
                throw new IllegalArgumentException("不能将文件夹移动到自身");
            }
            NoteFolder newParent = noteFolderRepository.findById(newParentId)
                .orElseThrow(() -> new IllegalArgumentException("目标文件夹不存在"));
            if (!newParent.getUser().getId().equals(user.getId())) {
                throw new IllegalArgumentException("无权移动到该文件夹");
            }
            // 检查是否移动到自己的子文件夹（防止循环）
            if (isDescendant(folderId, newParentId)) {
                throw new IllegalArgumentException("不能将文件夹移动到其子文件夹中");
            }
        }

        // 检查同级重名
        if (noteFolderRepository.existsByUserIdAndNameAndParentIdExcluding(
                user.getId(), folder.getName(), newParentId, folderId)) {
            throw new IllegalArgumentException("目标位置已存在同名文件夹");
        }

        folder.setParentId(newParentId);
        if (newSortOrder != null) {
            folder.setSortOrder(newSortOrder);
        }

        folder = noteFolderRepository.save(folder);
        return toFolderMap(folder);
    }

    /**
     * 获取文件夹路径（从根到当前文件夹）
     */
    public List<Map<String, Object>> getFolderPath(User user, Long folderId) {
        List<Map<String, Object>> path = new ArrayList<>();
        Long currentId = folderId;

        while (currentId != null) {
            NoteFolder folder = noteFolderRepository.findById(currentId)
                .orElseThrow(() -> new IllegalArgumentException("文件夹不存在"));

            if (!folder.getUser().getId().equals(user.getId())) {
                throw new IllegalArgumentException("无权访问该文件夹");
            }

            path.add(0, toFolderMap(folder));
            currentId = folder.getParentId();
        }

        return path;
    }

    /**
     * 获取文件夹详情
     */
    public Map<String, Object> getFolderById(User user, Long folderId) {
        NoteFolder folder = noteFolderRepository.findById(folderId)
            .orElseThrow(() -> new IllegalArgumentException("文件夹不存在"));

        if (!folder.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("无权访问该文件夹");
        }

        return toFolderMap(folder);
    }

    /**
     * 获取文件夹内的笔记（分页）
     */
    public Page<NoteListDto> getNotesByFolder(User user, Long folderId, int page, int size) {
        // 验证文件夹存在且属于当前用户
        NoteFolder folder = noteFolderRepository.findById(folderId)
            .orElseThrow(() -> new IllegalArgumentException("文件夹不存在"));

        if (!folder.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("无权访问该文件夹");
        }

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "commonNote.createdAt"));
        Page<SpecificNote> notePage = specificNoteRepository.findByUserIdAndFolderIdOrderByCommonNoteCreatedAtDesc(user.getId(), folderId, pageable);
        return noteService.toNoteListDtoPage(notePage);
    }

    // ========== 私有辅助方法 ==========

    /**
     * 递归构建文件夹树
     */
    private List<Map<String, Object>> buildTree(List<NoteFolder> allFolders, Long parentId) {
        return allFolders.stream()
            .filter(f -> Objects.equals(f.getParentId(), parentId))
            .map(f -> {
                Map<String, Object> node = toFolderMap(f);
                List<Map<String, Object>> children = buildTree(allFolders, f.getId());
                if (!children.isEmpty()) {
                    node.put("children", children);
                }
                return node;
            })
            .collect(Collectors.toList());
    }

    /**
     * 递归收集文件夹ID（包括自身和所有后代）
     */
    private void collectFolderIds(Long folderId, Set<Long> ids) {
        ids.add(folderId);
        List<Long> childIds = noteFolderRepository.findChildIdsByParentId(folderId);
        for (Long childId : childIds) {
            collectFolderIds(childId, ids);
        }
    }

    /**
     * 检查targetId是否是ancestorId的后代
     */
    private boolean isDescendant(Long ancestorId, Long targetId) {
        Long currentId = targetId;
        while (currentId != null) {
            if (currentId.equals(ancestorId)) {
                return true;
            }
            NoteFolder folder = noteFolderRepository.findById(currentId).orElse(null);
            if (folder == null) break;
            currentId = folder.getParentId();
        }
        return false;
    }

    /**
     * 将NoteFolder转换为Map（前端期望的格式）
     */
    private Map<String, Object> toFolderMap(NoteFolder folder) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", folder.getId());
        map.put("name", folder.getName());
        map.put("parentId", folder.getParentId());
        map.put("sortOrder", folder.getSortOrder());
        map.put("createdAt", folder.getCreatedAt());
        map.put("updatedAt", folder.getUpdatedAt());
        return map;
    }
}
