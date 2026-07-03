package com.notepartner.note.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.notepartner.note.dto.NoteFolderDto;
import com.notepartner.note.entity.NoteFolder;
import com.notepartner.note.entity.User;
import com.notepartner.note.exceptions.notes.NoteAccessDeniedException;
import com.notepartner.note.exceptions.notes.NoteNotFoundException;
import com.notepartner.note.repository.NoteFolderRepository;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class NoteFolderService {

	@Autowired
	private NoteFolderRepository noteFolderRepository;

	@Transactional
	public NoteFolderDto createFolder(NoteFolderDto dto, User user) {
		NoteFolder folder = new NoteFolder();
		folder.setName(dto.getName());
		folder.setParentId(dto.getParentId());
		folder.setUserId(user.getId());
		Long parentId = dto.getParentId();
		if (parentId != null && !noteFolderRepository.existsByIdAndUserId(parentId, user.getId())) {
			throw new NoteNotFoundException("父目录不存在或无权限");
		}
		int sortOrder = (int) noteFolderRepository.countByUserIdAndParentId(user.getId(), parentId);
		folder.setSortOrder(sortOrder);
		NoteFolder saved = noteFolderRepository.save(folder);
		return toDto(saved);
	}

	@Transactional
	public NoteFolderDto updateFolder(Long id, NoteFolderDto dto, User user) {
		NoteFolder folder = noteFolderRepository.findByIdAndUserId(id, user.getId())
				.orElseThrow(() -> new NoteNotFoundException("目录不存在或无权限"));
		if (dto.getName() != null && !dto.getName().isBlank()) {
			folder.setName(dto.getName());
		}
		if (dto.getParentId() != null) {
			if (id.equals(dto.getParentId())) {
				throw new NoteAccessDeniedException("不能将目录移动到自己下面");
			}
			if (!noteFolderRepository.existsByIdAndUserId(dto.getParentId(), user.getId())) {
				throw new NoteNotFoundException("目标父目录不存在或无权限");
			}
			if (isDescendant(id, dto.getParentId(), user.getId())) {
				throw new NoteAccessDeniedException("不能将目录移动到其子目录下");
			}
			folder.setParentId(dto.getParentId());
		} else if (dto.getParentId() == null && folder.getParentId() != null) {
			folder.setParentId(null);
		}
		NoteFolder saved = noteFolderRepository.save(folder);
		return toDto(saved);
	}

	@Transactional
	public void deleteFolder(Long id, User user) {
		NoteFolder folder = noteFolderRepository.findByIdAndUserId(id, user.getId())
				.orElseThrow(() -> new NoteNotFoundException("目录不存在或无权限"));
		// 子目录提升为顶层（保留 folderId 置空在 Note 上）
		noteFolderRepository.clearParentIdByFolderId(id);
		noteFolderRepository.clearFolderIdByFolderId(id);
		noteFolderRepository.delete(folder);
		log.info("删除目录: folderId={}, userId={}", id, user.getId());
	}

	@Transactional(readOnly = true)
	public List<NoteFolderDto> getFolderTree(Long userId) {
		List<NoteFolder> folders = noteFolderRepository.findByUserIdOrderBySortOrderAsc(userId);
		return buildTree(folders);
	}

	@Transactional(readOnly = true)
	public List<NoteFolderDto> getFolderTreeWithPath(Long userId) {
		List<NoteFolder> folders = noteFolderRepository.findByUserIdOrderBySortOrderAsc(userId);
		Map<Long, String> nameMap = folders.stream()
				.collect(Collectors.toMap(NoteFolder::getId, NoteFolder::getName, (a, b) -> a));
		List<NoteFolderDto> tree = buildTree(folders);
		tree.forEach(node -> enrichPath(node, nameMap, ""));
		return tree;
	}

	@Transactional(readOnly = true)
	public NoteFolderDto getFolderById(Long folderId, User user) {
		NoteFolder folder = noteFolderRepository.findByIdAndUserId(folderId, user.getId())
				.orElseThrow(() -> new NoteNotFoundException("目录不存在或无权限"));
		return toDto(folder);
	}

	@Transactional(readOnly = true)
	public List<NoteFolderDto> getFolderPath(Long folderId, Long userId) {
		List<NoteFolder> allFolders = noteFolderRepository.findByUserIdOrderBySortOrderAsc(userId);
		Map<Long, NoteFolder> folderMap = allFolders.stream()
				.collect(Collectors.toMap(NoteFolder::getId, f -> f, (a, b) -> a));
		List<NoteFolderDto> path = new ArrayList<>();
		NoteFolder current = folderMap.get(folderId);
		while (current != null) {
			path.add(0, toDto(current));
			current = current.getParentId() != null ? folderMap.get(current.getParentId()) : null;
		}
		return path;
	}

	@Transactional
	public NoteFolderDto moveFolder(Long id, Long newParentId, Integer newSortOrder, User user) {
		NoteFolder folder = noteFolderRepository.findByIdAndUserId(id, user.getId())
				.orElseThrow(() -> new NoteNotFoundException("目录不存在或无权限"));
		if (newParentId != null) {
			if (id.equals(newParentId)) {
				throw new NoteAccessDeniedException("不能将目录移动到自己下面");
			}
			if (!noteFolderRepository.existsByIdAndUserId(newParentId, user.getId())) {
				throw new NoteNotFoundException("目标父目录不存在或无权限");
			}
			if (isDescendant(id, newParentId, user.getId())) {
				throw new NoteAccessDeniedException("不能将目录移动到其子目录下");
			}
		}
		Long oldParentId = folder.getParentId();
		int oldSortOrder = folder.getSortOrder() != null ? folder.getSortOrder() : 0;
		folder.setParentId(newParentId);
		if (newSortOrder == null) {
			newSortOrder = (int) noteFolderRepository.countByUserIdAndParentId(user.getId(), newParentId);
		}
		folder.setSortOrder(newSortOrder);
		noteFolderRepository.save(folder);
		// 重新排序同一父目录下的兄弟节点
		reorderSiblings(user.getId(), oldParentId, id, oldSortOrder);
		reorderSiblings(user.getId(), newParentId, id, newSortOrder);
		return toDto(folder);
	}

	private void reorderSiblings(Long userId, Long parentId, Long excludeId, Integer insertedOrder) {
		List<NoteFolder> siblings = parentId == null
				? noteFolderRepository.findByUserIdAndParentIdIsNullOrderBySortOrderAsc(userId)
				: noteFolderRepository.findByUserIdAndParentIdOrderBySortOrderAsc(userId, parentId);
		siblings = siblings.stream().filter(f -> !f.getId().equals(excludeId))
				.sorted(Comparator.comparing(f -> f.getSortOrder() != null ? f.getSortOrder() : 0))
				.collect(Collectors.toList());
		int order = 0;
		for (NoteFolder sibling : siblings) {
			if (order == insertedOrder) {
				order++;
			}
			if (!sibling.getSortOrder().equals(order)) {
				sibling.setSortOrder(order);
				noteFolderRepository.save(sibling);
			}
			order++;
		}
	}

	private boolean isDescendant(Long ancestorId, Long targetId, Long userId) {
		List<NoteFolder> allFolders = noteFolderRepository.findByUserIdOrderBySortOrderAsc(userId);
		Map<Long, Long> parentMap = allFolders.stream()
				.filter(f -> f.getParentId() != null)
				.collect(Collectors.toMap(NoteFolder::getId, NoteFolder::getParentId, (a, b) -> a));
		Long current = targetId;
		while (current != null) {
			if (current.equals(ancestorId)) {
				return true;
			}
			current = parentMap.get(current);
		}
		return false;
	}

	private List<NoteFolderDto> buildTree(List<NoteFolder> folders) {
		Map<Long, NoteFolderDto> dtoMap = new LinkedHashMap<>();
		List<NoteFolderDto> roots = new ArrayList<>();
		for (NoteFolder folder : folders) {
			NoteFolderDto dto = toDto(folder);
			dtoMap.put(folder.getId(), dto);
			if (folder.getParentId() == null) {
				roots.add(dto);
			}
		}
		for (NoteFolder folder : folders) {
			if (folder.getParentId() != null) {
				NoteFolderDto parent = dtoMap.get(folder.getParentId());
				if (parent != null) {
					if (parent.getChildren() == null) {
						parent.setChildren(new ArrayList<>());
					}
					parent.getChildren().add(dtoMap.get(folder.getId()));
				}
			}
		}
		return roots;
	}

	private void enrichPath(NoteFolderDto node, Map<Long, String> nameMap, String parentPath) {
		String currentPath = parentPath.isEmpty() ? node.getName() : parentPath + " > " + node.getName();
		node.setPath(currentPath);
		if (node.getChildren() != null) {
			for (NoteFolderDto child : node.getChildren()) {
				enrichPath(child, nameMap, currentPath);
			}
		}
	}

	private NoteFolderDto toDto(NoteFolder folder) {
		return NoteFolderDto.builder()
				.id(folder.getId())
				.name(folder.getName())
				.parentId(folder.getParentId())
				.userId(folder.getUserId())
				.sortOrder(folder.getSortOrder())
				.createdAt(folder.getCreatedAt())
				.updatedAt(folder.getUpdatedAt())
				.build();
	}
}
