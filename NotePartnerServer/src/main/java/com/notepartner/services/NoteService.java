package com.notepartner.services;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import com.notepartner.dto.CollaboratorDto;
import com.notepartner.dto.ColorUpdateDto;
import com.notepartner.dto.LabelDto;
import com.notepartner.dto.ListItemsDto;
import com.notepartner.dto.NoteDto;
import com.notepartner.dto.NoteListDto;
import com.notepartner.entities.Label;
import com.notepartner.entities.ListItems;
import com.notepartner.entities.Note;
import com.notepartner.entities.NoteFolder;
import com.notepartner.entities.SpecificNote;
import com.notepartner.entities.User;
import com.notepartner.exceptions.labels.LabelNotDeletedException;
import com.notepartner.exceptions.labels.LabelNotFoundException;
import com.notepartner.exceptions.notes.CollaboratorAlreadyExistException;
import com.notepartner.exceptions.notes.CollaboratorDoesNotExistException;
import com.notepartner.exceptions.notes.CollaboratorNotDeletedException;
import com.notepartner.exceptions.notes.NoteNotDeletedException;
import com.notepartner.exceptions.notes.NoteNotFoundException;
import com.notepartner.exceptions.notes.NoteNotPersistedException;
import com.notepartner.exceptions.notes.NoteNotUpdatedException;
import com.notepartner.exceptions.notes.NotesNotFoundException;
import com.notepartner.exceptions.users.UserNotFoundException;
import com.notepartner.exceptions.notes.NoteAccessDeniedException;
import com.notepartner.repositories.LabelRepository;
import com.notepartner.repositories.ListItemsRepository;
import com.notepartner.repositories.NoteFolderRepository;
import com.notepartner.repositories.NoteRepository;
import com.notepartner.repositories.SpecificNoteRepository;
import com.notepartner.repositories.UserRepository;
import com.notepartner.utility.NoteUtils;
import com.notepartner.utility.ResponseErrorUtils;
import com.notepartner.utility.Utils;

import jakarta.persistence.EntityManager;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.annotation.Transactional;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class NoteService {

	@Autowired
	private LabelService labelService;

	// 修复 BUG-BE-08：补充 @Autowired 注解，否则使用 listItemsRepository 的方法会抛 NPE
	@Autowired
	private ListItemsRepository listItemsRepository;

	@Autowired
	private NoteRepository noteRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private LabelRepository labelRepository;

	@Autowired
	private SpecificNoteRepository specificNoteRepository;

	@Autowired
	private NoteFolderRepository noteFolderRepository;

	@Autowired
	private VersionService versionService;

	@Autowired
	private EntityManager entityManager;

	@Autowired
	private SimpMessagingTemplate messagingTemplate;

	@Transactional
	public NoteDto createNewNote(NoteDto noteDto, User user) {
		// 验证用户对象有效性
		if (user == null) {
			throw new UserNotFoundException("用户未登录");
		}
		if (user.getId() == null) {
			throw new UserNotFoundException("用户ID无效");
		}
		
		// 通过 userRepository 获取持久化用户，避免 merge 操作在没有事务时失败
		User managedUser = userRepository.findById(user.getId())
				.orElseThrow(() -> new UserNotFoundException());

		// 验证笔记内容：标题、内容、图片、标签、协作者、待办项至少有一个非空
		if (isNoteEmpty(noteDto)) {
			throw new NoteNotPersistedException("笔记内容不能为空：标题、内容、图片、标签、协作者或待办项至少需要一个");
		}

		// 修复 BUG-BE-06：移除存储层 HTML 转义，XSS 防护应由前端渲染层负责
		// （React 默认对插值内容进行转义）。存储转义会导致数据被双重转义，污染原始内容。

		try {
			SpecificNote specificNote = new SpecificNote();
			Note savedNote = setSpecificNoteFromNoteDto(noteDto, specificNote, managedUser);
			log.info(NoteUtils.NOTE_PERSIST_SUCCESS, savedNote);
			return setNoteDtoFromNote(savedNote, managedUser);
		} catch (Exception ex) {
			log.error(NoteUtils.NOTE_PERSIST_ERROR, new NoteNotPersistedException(ex.getMessage()));
			throw new NoteNotPersistedException(ex.getMessage());
		}
	}

	@Transactional
	public NoteDto updateExistingNote(NoteDto noteDto, User user) {
		// 验证用户对象有效性
		if (user == null) {
			throw new UserNotFoundException("用户未登录");
		}
		if (user.getId() == null) {
			throw new UserNotFoundException("用户ID无效");
		}
		
		// 通过 userRepository 获取持久化用户，避免 merge 操作在没有事务时失败
		User managedUser = userRepository.findById(user.getId())
				.orElseThrow(() -> new UserNotFoundException());

		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteDto.getId())
				.orElseThrow(() -> new NoteNotFoundException());

		// 验证用户有权编辑此笔记
		verifyNoteEditPermission(note, managedUser);

		// 验证笔记未归档（归档笔记为只读）
		verifyNoteNotArchived(note);

		// 验证笔记内容：标题、内容、图片、标签、协作者、待办项至少有一个非空
		if (isNoteEmpty(noteDto)) {
			throw new NoteNotUpdatedException("笔记内容不能为空：标题、内容、图片、标签、协作者或待办项至少需要一个");
		}

		// 修复 BUG-BE-06：移除存储层 HTML 转义，XSS 防护应由前端渲染层负责

		try {
			// 步骤 3：更新前保存版本快照
			versionService.saveVersion(note, managedUser.getId(), "用户编辑");
			
			Note savedNote = setSpecificNoteFromNoteDto(noteDto, note, managedUser);
			log.info(NoteUtils.NOTE_UPDATE_SUCCESS, savedNote);
			return setNoteDtoFromNote(savedNote, managedUser);
		} catch (Exception ex) {
			log.error(NoteUtils.NOTE_UPDATE_ERROR, ex.getMessage(), ex);
			throw new NoteNotUpdatedException(ex.getMessage(), ex);
		}
	}

	@Transactional
	public NoteDto addCollaboratorToNote(User user, Long noteId, String collaboratorEmail) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());

		// 验证用户为笔记创建者（仅创建者可添加协作者）
		verifyNoteCreator(note, user);

		// 验证笔记未归档（归档笔记为只读）
		verifyNoteNotArchived(note);

		// 不允许将自己添加为协作者
		if (user.getEmail().equals(collaboratorEmail)) {
			throw new CollaboratorAlreadyExistException("Cannot add yourself as a collaborator");
		}

		User collaborator = userRepository.findByEmail(collaboratorEmail)
				.orElseThrow(() -> new CollaboratorDoesNotExistException(
						ResponseErrorUtils.COLLABORATOR_DOES_NOT_EXIST_ERROR.getMessage()));
		// 移除角色限制，允许任何角色的用户作为协作者

		Note commonNote = note.getCommonNote();

		// 不允许将笔记 owner 添加为协作者
		if (commonNote.getCreatedBy() != null && commonNote.getCreatedBy().getEmail().equals(collaboratorEmail)) {
			throw new CollaboratorAlreadyExistException("Cannot add the note owner as a collaborator");
		}

		// 直接查询 note_collaborator 联合表检查重复（权威数据源）
		int collabCount = specificNoteRepository.countCollaboratorByNoteIdAndUserId(
				commonNote.getId(), collaborator.getId());
		log.info("addCollaborator check: specificNoteId={}, commonNoteId={}, collaboratorId={}, collaboratorEmail={}, collabCount={}",
				noteId, commonNote.getId(), collaborator.getId(), collaboratorEmail, collabCount);
		if (collabCount > 0) {
			log.error(NoteUtils.COLLABORATOR_ALREADY_EXIST_ERROR);
			throw new CollaboratorAlreadyExistException(
					ResponseErrorUtils.COLLABORATOR_ALREADY_EXIST_ERROR.getMessage());
		}

		// 修改 OWNING 端 (User.noteList) 才能写入 note_collaborator 联合表
		// Note.collaboratorList 是 mappedBy（inverse 端），修改它不会更新联合表
		if (collaborator.getNoteList() == null) {
			collaborator.setNoteList(new ArrayList<>());
		}
		collaborator.getNoteList().add(commonNote);

		// 同步 inverse 端（内存一致性，非必须但推荐）
		if (commonNote.getCollaboratorList() == null) {
			commonNote.setCollaboratorList(new ArrayList<>());
		}
		commonNote.getCollaboratorList().add(collaborator);

		try {
			SpecificNote specificNote = new SpecificNote();
			specificNote.setCommonNote(commonNote);
			specificNote.setUser(collaborator);
			specificNote.setRole(Utils.Role.COLLABORATOR);
			specificNote.setPermission(com.notepartner.enums.Permission.EDIT);
			List<SpecificNote> specificNoteList = commonNote.getSpecificNoteList();
			if (specificNoteList == null) {
				specificNoteList = new ArrayList<>();
			}
			specificNoteList.add(specificNote);
			commonNote.setSpecificNoteList(specificNoteList);
			Note savedNote = noteRepository.save(commonNote);
			log.info(NoteUtils.NOTE_UPDATE_SUCCESS, savedNote);
			
			// 广播协作者添加事件到 WebSocket，通知所有正在查看此笔记的用户
			broadcastCollaboratorChange(commonNote.getId(), "collaborator_added", collaborator, user);
			
			return setNoteDtoFromNote(savedNote, user);
		} catch (Exception ex) {
			log.error(NoteUtils.NOTE_UPDATE_ERROR, ex.getMessage(), ex);
			throw new NoteNotUpdatedException(ex.getMessage(), ex);
		}
	}

	@Transactional
	public NoteDto deleteCollaboratorFromNote(User user, Long noteId, String collaboratorEmail) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		
		// 验证用户为笔记创建者（仅创建者可删除协作者）
		verifyNoteCreator(note, user);

		// 验证笔记未归档（归档笔记为只读）
		verifyNoteNotArchived(note);
		
		User collaborator = userRepository.findByEmail(collaboratorEmail)
				.orElseThrow(() -> new CollaboratorDoesNotExistException(
						ResponseErrorUtils.COLLABORATOR_DOES_NOT_EXIST_ERROR.getMessage()));
		Note commonNote = note.getCommonNote();

		// Remove from in-memory collections before DB deletion
		if (commonNote.getCollaboratorList() != null) {
			commonNote.getCollaboratorList().removeIf(u -> u.getEmail().equals(collaboratorEmail));
		}
		if (collaborator.getNoteList() != null) {
			collaborator.getNoteList().removeIf(n -> n.getId().equals(commonNote.getId()));
		}

		// Delete collaborator's SpecificNote and join table entries
		SpecificNote collabNote = specificNoteRepository.findByCommonNoteAndUser(commonNote, collaborator);
		if (collabNote == null) {
			throw new CollaboratorNotDeletedException("Collaborator is not associated with this note");
		}
		specificNoteRepository.deleteAllByNoteId(collabNote.getId());
		specificNoteRepository.deleteByCommonNoteIdAndUserId(commonNote.getId(), collaborator.getId());
		specificNoteRepository.deleteCollaboratorByUserIdAndCommonNoteId(collaborator.getId(),
				commonNote.getId());

		// Save the common note to persist in-memory collection changes
		noteRepository.save(commonNote);

		// Flush to ensure database consistency, but do NOT clear the persistence context.
		// entityManager.clear() detaches all managed entities, forcing re-fetches and
		// making subsequent code fragile and inefficient.
		entityManager.flush();

		log.info(NoteUtils.COLLABORATOR_DELETE_SUCCESS, collaborator.getId());

		// 广播协作者移除事件到 WebSocket，通知所有正在查看此笔记的用户
		broadcastCollaboratorChange(commonNote.getId(), "collaborator_removed", collaborator, user);

		// Re-fetch the note with all details to return consistent DTO
		SpecificNote fullNote = specificNoteRepository.findByIdWithAllDetails(note.getId())
				.orElseThrow(() -> new NoteNotFoundException());
		return setNoteDtoFromNote(fullNote.getCommonNote(), user);
	}

	@Transactional
	public NoteDto addLabelToNote(User user, Long noteId, Long labelId) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		// 验证用户有权编辑此笔记
		verifyNoteEditPermission(note, user);
		// 验证笔记未归档（归档笔记为只读）
		verifyNoteNotArchived(note);
		try {
			Label label = labelRepository.findById(labelId).orElseThrow(() -> new LabelNotFoundException());
			// 去重检查：标签已关联此笔记时直接返回成功（幂等）
			if (note.getLabelSet() != null && note.getLabelSet().stream().anyMatch(l -> l.getId().equals(labelId))) {
				log.info("Label {} already exists in note {}, skipping duplicate add", labelId, noteId);
				return setNoteDtoFromNote(note.getCommonNote(), user);
			}
			if (note.getLabelSet() == null) {
				Set<Label> labelSet = new HashSet<Label>();
				labelSet.add(label);
				note.setLabelSet(labelSet);
			} else {
				note.getLabelSet().add(label);
			}

			if (label.getNoteList() != null) {
				label.getNoteList().add(note);
			} else {
				List<SpecificNote> noteList = new ArrayList<SpecificNote>();
				noteList.add(note);
				label.setNoteList(noteList);
			}
			NoteDto noteDto = saveNoteAndReturnDto(user, note);
			log.info(NoteUtils.NOTE_UPDATE_SUCCESS);
			return noteDto;
		} catch (Exception ex) {
			log.error(NoteUtils.NOTE_UPDATE_ERROR, ex.getMessage(), ex);
			throw new NoteNotUpdatedException(ex.getMessage(), ex);
		}
	}

	@Transactional
	public NoteDto addNewLabelToNote(User user, Long noteId, LabelDto labelDto) {
		LabelDto newlabelDto = labelService.createNewLabel(labelDto, user);
		return addLabelToNote(user, noteId, newlabelDto.getId());
	}

	@Transactional
	public NoteDto deleteLabelFromNote(User user, Long noteId, Long labelId) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		// 验证用户有权编辑此笔记
		verifyNoteEditPermission(note, user);
		// 验证笔记未归档（归档笔记为只读）
		verifyNoteNotArchived(note);
		try {
			Set<Label> labelSet = note.getLabelSet();
			// null 检查：labelSet 为空时无需删除
			if (labelSet == null || labelSet.isEmpty()) {
				log.info(NoteUtils.LABEL_DELETE_SUCCESS, labelId);
				return setNoteDtoFromNote(note.getCommonNote(), user);
			}
			// 原地修改：使用 removeIf 让 Hibernate PersistentSet 检测到变更
			// 替换整个集合（setLabelSet）可能导致 PersistentSet 无法检测变更
			labelSet.removeIf(label -> label.getId().equals(labelId));
			NoteDto noteDto = saveNoteAndReturnDto(user, note);
			log.info(NoteUtils.LABEL_DELETE_SUCCESS, labelId);
			return noteDto;
		} catch (Exception ex) {
			log.error(NoteUtils.LABEL_DELETE_ERROR, labelId, new LabelNotDeletedException(ex.getMessage()));
			throw new LabelNotDeletedException(ex.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public List<NoteDto> getAllNotesForUser(User user) {
		try {
			List<SpecificNote> noteList = specificNoteRepository.findAllByUserOrderByCommonNoteCreatedAtDesc(user);
			List<NoteDto> noteDtoList = getNoteDtoFromNoteList(noteList, user);
			return noteDtoList;
		} catch (Exception exp) {
			log.error(NoteUtils.ERROR_FETCHING_NOTES_FOR_USER, user, new NotesNotFoundException(exp.getMessage()));
			throw new NotesNotFoundException(exp.getMessage());

		}
	}

	@Transactional(readOnly = true)
	public List<NoteDto> getAllNotesNonTrashedNonArchivedByUser(User user) {
		try {
			List<SpecificNote> noteList = specificNoteRepository
					.findAllByUserAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(user);
			List<NoteDto> noteDtoList = getNoteDtoFromNoteList(noteList, user);
			return noteDtoList;
		} catch (Exception exp) {
			log.error(NoteUtils.ERROR_FETCHING_NOTES_FOR_USER, user, new NotesNotFoundException(exp.getMessage()));
			throw new NotesNotFoundException(exp.getMessage());

		}
	}

	@Transactional(readOnly = true)
	public List<NoteDto> getAllNotesWithLabelsByUser(User user) {
		// TODO Auto-generated method stub
		List<NoteDto> noteDtoList = getAllNotesForUser(user);
		List<NoteDto> notesWithLabels = noteDtoList.stream().filter(noteDto -> {
			return !noteDto.getLabelSet().isEmpty();
		}).collect(Collectors.toList());
		return notesWithLabels;
	}

	// 步骤 7：改用单条 JPQL 查询替代内存 O(n×m) 计算
	// 步骤 9.1：修复 Long==比较 bug（已通过单条 JPQL 自动修复）
	public Map<Long, List<Long>> getAllNotesByUserAndLabelIds(User user) {
		// 单条 JPQL 查询替代内存 O(n×m) 计算
		List<Object[]> results = specificNoteRepository.findNoteIdAndLabelIdByUser(user);

		Map<Long, List<Long>> notesMap = new HashMap<>();
		List<Long> allNoteIds = new ArrayList<>();
		for (Object[] row : results) {
			Long noteId = (Long) row[0];
			Long labelId = (Long) row[1];
			notesMap.computeIfAbsent(labelId, k -> new ArrayList<>()).add(noteId);
			allNoteIds.add(noteId);
		}
		notesMap.put((long) 0, allNoteIds);
		return notesMap;
	}

	@Transactional(readOnly = true)
	public List<NoteDto> getNotesByUserAndLabelId(User user, Long labelId) {
		try {
			Label label = labelRepository.findById(labelId)
					.orElseThrow(() -> new LabelNotFoundException());
			List<SpecificNote> noteList = specificNoteRepository.findByUserAndLabelOrderByCommonNoteCreatedAtDesc(user,
					label);
			List<NoteDto> noteDtoList = getNoteDtoFromNoteList(noteList, user);
			return noteDtoList;
		} catch (Exception exp) {
			log.error(NoteUtils.ERROR_FETCHING_NOTES_FOR_USER, user, new NotesNotFoundException(exp.getMessage()));
			throw new NotesNotFoundException(exp.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public List<NoteDto> getAllNotesByIsTrashed(User user) {
		try {
			List<SpecificNote> noteList = specificNoteRepository
					.findAllByUserAndIsTrashedTrueOrderByUpdatedAtDesc(user);
			List<NoteDto> noteDtoList = getNoteDtoFromNoteList(noteList, user);
			return noteDtoList;
		} catch (Exception exp) {
			log.error(NoteUtils.ERROR_FETCHING_NOTES_FOR_USER, user, new NoteNotFoundException(exp.getMessage()));
			throw new NoteNotFoundException(exp.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public List<NoteDto> getAllNotesByIsArchived(User user) {
		try {
			List<SpecificNote> noteList = specificNoteRepository
					.findAllByUserAndIsArchivedTrueOrderByCommonNoteUpdatedAtDesc(user);
			List<NoteDto> noteDtoList = getNoteDtoFromNoteList(noteList, user);
			return noteDtoList;
		} catch (Exception exp) {
			log.error(NoteUtils.ERROR_FETCHING_NOTES_FOR_USER, user, new NoteNotFoundException(exp.getMessage()));
			throw new NoteNotFoundException(exp.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public List<NoteDto> getAllNotesByReminder(User user) {
		try {
			List<SpecificNote> noteList = specificNoteRepository
					.findAllByUserAndReminderNotNullOrderByCommonNoteCreatedAtDesc(user);
			List<NoteDto> noteDtoList = getNoteDtoFromNoteList(noteList, user);
			return noteDtoList;
		} catch (Exception exp) {
			log.error(NoteUtils.ERROR_FETCHING_NOTES_FOR_USER, user, new NoteNotFoundException(exp.getMessage()));
			throw new NoteNotFoundException(exp.getMessage());
		}
	}

	// ========== 步骤 6：分页查询方法 ==========

	@Transactional(readOnly = true)
	public Page<NoteDto> getAllNotesForUser(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(user, pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	@Transactional(readOnly = true)
	public Page<NoteDto> getAllTrashedNotes(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserAndIsTrashedTrueOrderByUpdatedAtDesc(user, pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	@Transactional(readOnly = true)
	public Page<NoteDto> getAllArchivedNotes(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserAndIsArchivedTrueOrderByCommonNoteUpdatedAtDesc(user, pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	@Transactional(readOnly = true)
	public Page<NoteDto> getNotesByUserAndLabelId(User user, Long labelId, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserAndLabelId(user, labelId, pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	@Transactional(readOnly = true)
	public Page<NoteDto> getAllNotesByReminder(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserAndReminderNotNullOrderByCommonNoteCreatedAtDesc(user, pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	// ========== 步骤 7：轻量级列表 DTO（NoteListDto）==========

	@Transactional(readOnly = true)
	public Page<NoteListDto> getAllNoteListForUser(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(user, pageable);

		// 批量查询关联数据，避免懒加载 N+1
		List<Long> specificNoteIds = notePage.getContent().stream().map(SpecificNote::getId).collect(Collectors.toList());
		List<Long> commonNoteIds = notePage.getContent().stream().map(sn -> sn.getCommonNote().getId()).collect(Collectors.toList());

		Map<Long, Long> labelCountMap = specificNoteIds.isEmpty() ? Collections.emptyMap() :
				specificNoteRepository.countLabelsBySpecificNoteIds(specificNoteIds).stream()
						.collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
		Map<Long, Long> collabCountMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.countCollaboratorsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
		Map<Long, Boolean> hasImagesMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.hasImagesByNoteIds(commonNoteIds).stream()
						.collect(Collectors.toMap(row -> (Long) row[0], row -> (Boolean) row[1]));
		Map<Long, Boolean> hasListItemsMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.hasListItemsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.toMap(row -> (Long) row[0], row -> (Boolean) row[1]));
		// 批量查询清单项详情
		Map<Long, List<ListItemsDto>> listItemsMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.findListItemsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> toListItemsDto((ListItems) row[1]), Collectors.toList())
						));

		return notePage.map(sn -> toListDto(sn, labelCountMap, collabCountMap, hasImagesMap, hasListItemsMap, listItemsMap));
	}

	// 批量构建 NoteListDto，避免集合懒加载 N+1
	private NoteListDto toListDto(SpecificNote specificNote, Map<Long, Long> labelCountMap, Map<Long, Long> collabCountMap,
			Map<Long, Boolean> hasImagesMap, Map<Long, Boolean> hasListItemsMap, Map<Long, List<ListItemsDto>> listItemsMap) {
		Note note = specificNote.getCommonNote();
		int labelCount = 0;
		int collabCount = 0;
		if (labelCountMap != null) {
			labelCount = labelCountMap.getOrDefault(specificNote.getId(), 0L).intValue();
		}
		if (collabCountMap != null) {
			collabCount = collabCountMap.getOrDefault(note.getId(), 0L).intValue();
		}
		boolean hasImages = hasImagesMap != null && hasImagesMap.getOrDefault(note.getId(), false);
		boolean hasListItems = hasListItemsMap != null && hasListItemsMap.getOrDefault(note.getId(), false);
		List<ListItemsDto> listItems = listItemsMap != null ? listItemsMap.getOrDefault(note.getId(), new ArrayList<>()) : new ArrayList<>();
		return NoteListDto.builder()
				.id(specificNote.getId())
				.title(note.getTitle())
				.contentPreview(truncate(note.getContent(), 200))
				.color(specificNote.getColor())
				.isPinned(specificNote.isPinned())
				.isArchived(specificNote.isArchived())
				.isTrashed(specificNote.isTrashed())
				.folderId(specificNote.getFolderId())
				.reminder(specificNote.getReminder())
				.createdBy(note.getCreatedBy() != null ? note.getCreatedBy().getFullName() : "未知")
				.createdAt(note.getCreatedAt())
				.updatedAt(note.getUpdatedAt())
				.collaboratorCount(collabCount)
				.labelCount(labelCount)
				.hasImages(hasImages)
				.hasListItems(hasListItems)
				.listItems(listItems)
				.build();
	}

	// ListItems 实体转 DTO
	private ListItemsDto toListItemsDto(ListItems item) {
		ListItemsDto dto = new ListItemsDto();
		dto.setId(item.getId());
		dto.setContent(item.getContent());
		dto.setDone(item.isDone());
		dto.setOrderIndex(item.getOrderIndex());
		dto.setCreatedAt(item.getCreatedAt());
		dto.setUpdatedAt(item.getUpdatedAt());
		return dto;
	}

	/**
	 * 公共方法：将 Page<SpecificNote> 转换为 Page<NoteListDto>，包含批量关联数据填充。
	 * 供 FolderService 等外部服务调用。
	 */
	@Transactional(readOnly = true)
	public Page<NoteListDto> toNoteListDtoPage(Page<SpecificNote> notePage) {
		List<Long> specificNoteIds = notePage.getContent().stream().map(SpecificNote::getId).collect(Collectors.toList());
		List<Long> commonNoteIds = notePage.getContent().stream().map(sn -> sn.getCommonNote().getId()).collect(Collectors.toList());

		Map<Long, Long> labelCountMap = specificNoteIds.isEmpty() ? Collections.emptyMap() :
				specificNoteRepository.countLabelsBySpecificNoteIds(specificNoteIds).stream()
						.collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
		Map<Long, Long> collabCountMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.countCollaboratorsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
		Map<Long, Boolean> hasImagesMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.hasImagesByNoteIds(commonNoteIds).stream()
						.collect(Collectors.toMap(row -> (Long) row[0], row -> (Boolean) row[1]));
		Map<Long, Boolean> hasListItemsMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.hasListItemsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.toMap(row -> (Long) row[0], row -> (Boolean) row[1]));
		Map<Long, List<ListItemsDto>> listItemsMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.findListItemsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> toListItemsDto((ListItems) row[1]), Collectors.toList())
						));

		return notePage.map(sn -> toListDto(sn, labelCountMap, collabCountMap, hasImagesMap, hasListItemsMap, listItemsMap));
	}

	private String truncate(String text, int maxLength) {
		if (text == null) return null;
		return text.length() > maxLength ? text.substring(0, maxLength) + "..." : text;
	}

	/**
	 * 分页场景批量填充 labelSet、collaboratorList、images 和 listItems，避免 N+1 查询。
	 * 使用批量查询替代逐条懒加载。
	 */
	private Page<NoteDto> enrichNoteDtoPage(Page<SpecificNote> notePage, User user) {
		List<Long> specificNoteIds = notePage.getContent().stream()
				.map(SpecificNote::getId).collect(Collectors.toList());
		List<Long> commonNoteIds = notePage.getContent().stream()
				.map(sn -> sn.getCommonNote().getId()).collect(Collectors.toList());

		Map<Long, Set<LabelDto>> labelsMap = specificNoteIds.isEmpty() ? Collections.emptyMap() :
				specificNoteRepository.findLabelsBySpecificNoteIds(specificNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> getLabelDto((Label) row[1]), Collectors.toSet())
						));
		Map<Long, List<CollaboratorDto>> collabsMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.findCollaboratorsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> getCollaboratorDto((User) row[1]), Collectors.toList())
						));
		// 批量查询清单项详情，避免逐条懒加载 N+1
		Map<Long, List<ListItemsDto>> listItemsMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.findListItemsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> toListItemsDto((ListItems) row[1]), Collectors.toList())
						));
		// 批量查询图片URL，避免逐条懒加载 N+1
		Map<Long, List<String>> imagesMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.findImagesByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> (String) row[1], Collectors.toList())
						));

		return notePage.map(sn -> {
			NoteDto dto = setNoteDtoFromSpecificNote(sn, user);
			dto.setLabelSet(labelsMap.getOrDefault(sn.getId(), new HashSet<>()));
			dto.setCollaboratorList(collabsMap.getOrDefault(sn.getCommonNote().getId(), new ArrayList<>()));
			dto.setListItems(listItemsMap.getOrDefault(sn.getCommonNote().getId(), new ArrayList<>()));
			dto.setImages(imagesMap.getOrDefault(sn.getCommonNote().getId(), new ArrayList<>()));
			return dto;
		});
	}

	@Transactional
	public NoteDto saveNoteAndReturnDto(User user, SpecificNote note) {
		try {
			SpecificNote specificNote = specificNoteRepository.save(note);
			Note commonNote = specificNote.getCommonNote();
			// 触发 commonNote 的 updatedAt 审计更新，确保排序和 DTO 中 updatedAt 正确
			commonNote.setUpdatedAt(LocalDateTime.now());
			// 关键修复：CommonFields 未配置 @LastModifiedBy 审计，updatedBy 不会被自动填充。
			// 必须手动设置，否则 setNoteDtoFromNote 中 getCollaboratorDto(note.getUpdatedBy())
			// 会因 updatedBy 为 null 触发 NullPointerException（NPE 的 getMessage() 返回 null，
			// 导致异常消息为 null，难以排查）。
			commonNote.setUpdatedBy(user);
			noteRepository.save(commonNote);
			// 重新查询完整数据，避免保存后集合状态不一致触发 N+1
			SpecificNote fullNote = specificNoteRepository.findByIdWithAllDetails(specificNote.getId())
					.orElseThrow(() -> new NoteNotFoundException());
			log.info(NoteUtils.NOTE_UPDATE_SUCCESS);
			return setNoteDtoFromNote(fullNote.getCommonNote(), user);
		} catch (NoteNotFoundException ex) {
			// 业务异常直接抛出，不包装为 NoteNotUpdatedException，避免丢失原始语义
			throw ex;
		} catch (Exception ex) {
			// 改进：保留原始异常 cause，并打印完整堆栈（之前只记录 ex.getMessage()，
			// NPE 时为 null，无法定位真正的错误位置）
			log.error(NoteUtils.NOTE_UPDATE_ERROR, ex.getMessage(), ex);
			throw new NoteNotUpdatedException(ex.getMessage(), ex);
		}
	}

	@Transactional
	public NoteDto updateColorOfNote(User user, ColorUpdateDto colorDto) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(colorDto.getNoteId())
				.orElseThrow(() -> new NoteNotFoundException());
		// 验证用户有权编辑此笔记
		verifyNoteEditPermission(note, user);
		// 验证笔记未归档（归档笔记为只读）
		verifyNoteNotArchived(note);
		note.setColor(colorDto.getColor());
		return saveNoteAndReturnDto(user, note);
	}

	@Transactional
	public NoteDto pinNote(User user, Long noteId) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		// 验证用户有权编辑此笔记
		verifyNoteEditPermission(note, user);
		note.setArchived(false);
		note.setTrashed(false);
		note.setPinned(!note.isPinned());
		return saveNoteAndReturnDto(user, note);
	}

	@Transactional
	public NoteDto archiveNote(User user, Long noteId) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		// 仅笔记创建者可以归档，归档影响全局（所有协作者）
		verifyNoteCreator(note, user);
		Note commonNote = note.getCommonNote();
		Long commonNoteId = commonNote.getId();
		if (note.isArchived()) {
			// 已归档 -> 取消归档（全局）
			commonNote.setArchived(false);
			commonNote.setArchivedAt(null);
			specificNoteRepository.unarchiveByCommonNoteIds(List.of(commonNoteId));
		} else {
			// 未归档 -> 归档（全局）
			commonNote.setArchived(true);
			commonNote.setArchivedAt(LocalDateTime.now());
			specificNoteRepository.archiveByCommonNoteIds(List.of(commonNoteId));
		}
		commonNote.setTrashed(false);
		commonNote.setTrashedAt(null);
		note.setPinned(false);
		// 刷新当前用户的 SpecificNote 状态
		note.setArchived(commonNote.isArchived());
		note.setTrashed(false);
		return saveNoteAndReturnDto(user, note);
	}

	@Transactional
	public NoteDto trashNote(User user, Long noteId) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		// 仅笔记创建者可以删除，删除影响全局（所有协作者）
		verifyNoteCreator(note, user);
		Note commonNote = note.getCommonNote();
		Long commonNoteId = commonNote.getId();
		if (note.isTrashed()) {
			// 已在回收站 -> 恢复（全局）
			commonNote.setTrashed(false);
			commonNote.setTrashedAt(null);
			specificNoteRepository.restoreByCommonNoteIds(List.of(commonNoteId));
		} else {
			// 未在回收站 -> 移入回收站（全局）
			commonNote.setTrashed(true);
			commonNote.setTrashedAt(LocalDateTime.now());
			specificNoteRepository.trashByCommonNoteIds(List.of(commonNoteId));
		}
		commonNote.setArchived(false);
		commonNote.setArchivedAt(null);
		note.setPinned(false);
		// 刷新当前用户的 SpecificNote 状态
		note.setTrashed(commonNote.isTrashed());
		note.setArchived(false);
		return saveNoteAndReturnDto(user, note);
	}

	// 步骤 2：修复删除笔记 - 完整清理孤儿数据
	// 步骤 4：移除重复 findByEmail
	@Transactional
	public boolean deleteNoteByUserAndId(User currentUser, Long noteId) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		// 仅笔记创建者可以删除笔记
		verifyNoteCreator(note, currentUser);
		// 验证笔记未归档（归档笔记为只读，禁止删除）
		verifyNoteNotArchived(note);
		try {
			Note commonNote = note.getCommonNote();
			List<SpecificNote> noteList = specificNoteRepository.findAllByCommonNote(commonNote);

			// 1. 清理当前 SpecificNote 的 note_label 关联
			specificNoteRepository.deleteAllByNoteId(note.getId());

			// 2. 删除当前用户的 SpecificNote
			specificNoteRepository.delete(note);

			// 3. 删除当前用户在 note_collaborator 中的记录
			specificNoteRepository.deleteCollaboratorByUserIdAndCommonNoteId(
					currentUser.getId(), commonNote.getId());

			// 4. 如果没有其他协作者，彻底删除公共笔记
			if (noteList.size() == 1) {
				log.info(NoteUtils.NOTE_PERMANENT_DELETE_SUCCESS);
				noteRepository.deleteNoteImages(commonNote.getId());
				noteRepository.deleteListItems(commonNote.getId());
				noteRepository.deleteById(commonNote.getId());
			}
			log.info(NoteUtils.NOTE_DELETE_SUCCESS);
			return true;
		} catch (Exception ex) {
			log.error(NoteUtils.ERROR_DELETING_NOTE_FOR_USER, new NoteNotDeletedException(ex.getMessage()));
			throw new NoteNotDeletedException(ex.getMessage());
		}
	}

	@Transactional
	public void insertListItemAtPosition(Note note, ListItems newItem, int position) {
		List<ListItems> listItems = note.getListItems();
		for (int i = position; i < listItems.size(); i++) {
			ListItems item = listItems.get(i);
			item.setOrderIndex(item.getOrderIndex() + 1);
		}
		newItem.setOrderIndex(position);
		listItems.add(position, newItem);
		listItemsRepository.saveAll(listItems);
		listItemsRepository.save(newItem);
	}

	@Transactional
	public void removeListItem(Note note, ListItems itemToRemove) {
		List<ListItems> listItems = note.getListItems();
		int removedIndex = itemToRemove.getOrderIndex();
		listItems.remove(itemToRemove);
		for (ListItems item : listItems) {
			if (item.getOrderIndex() > removedIndex) {
				item.setOrderIndex(item.getOrderIndex() - 1);
			}
		}
		listItemsRepository.saveAll(listItems);
	}

	private List<NoteDto> getNoteDtoFromNoteList(List<SpecificNote> noteList, User user) {
		List<NoteDto> noteDtoList = noteList.stream().map(specificNote -> {
			Note note = specificNote.getCommonNote();
			return setNoteDtoFromNote(note, user);
		}).collect(Collectors.toList());
		log.info(NoteUtils.NOTE_FETCH_SUCCESS, user);
		return noteDtoList;
	}

	private CollaboratorDto getCollaboratorDto(User user) {
		// 防御性 null 检查：历史数据或未设置 updatedBy/createdBy 时可能为 null，
		// 直接访问 user.getId() 会触发 NullPointerException
		if (user == null) {
			return null;
		}
		CollaboratorDto collaboratorDto = new CollaboratorDto();
		collaboratorDto.setId(user.getId());
		collaboratorDto.setName(user.getFullName());
		collaboratorDto.setEmail(user.getEmail());
		collaboratorDto.setProfilePicture(user.getProfilePicture());
		return collaboratorDto;
	}

	private LabelDto getLabelDto(Label label) {
		LabelDto labelDto = new LabelDto();
		labelDto.setId(label.getId());
		labelDto.setLabelName(label.getLabelName());
		labelDto.setImportant(label.isImportant());
		labelDto.setCreatedAt(label.getCreatedAt());
		labelDto.setUpdatedAt(label.getUpdatedAt());
		return labelDto;
	}

	/**
	 * 从 Note 和已知的 SpecificNote 构建 NoteDto（跳过 specificNoteList 重新查找）。
	 * 用于 getNoteById 等场景，避免 Hibernate 代理 equals 问题。
	 */
	private NoteDto setNoteDtoFromNote(Note note, SpecificNote specificNote, User user) {
		NoteDto noteDto = new NoteDto();
		noteDto.setTitle(note.getTitle());
		noteDto.setContent(note.getContent());
		setNoteDtoListItemsFromNoteListItems(noteDto, note.getListItems());
		noteDto.setImages(note.getImages());
		noteDto.setCreatedBy(getCollaboratorDto(note.getCreatedBy()));

		if (note.getCollaboratorList() != null) {
			List<User> collaboratorList = note.getCollaboratorList();
			List<CollaboratorDto> collaboratorDtoList = collaboratorList.stream().map(collaboratorItem -> {
				CollaboratorDto collaboratorDto = getCollaboratorDto(collaboratorItem);
				return collaboratorDto;
			}).collect(Collectors.toList());
			noteDto.setCollaboratorList(collaboratorDtoList);
		}

		noteDto.setId(specificNote.getId());
		noteDto.setCommonNoteId(note.getId());
		noteDto.setColor(specificNote.getColor());
		noteDto.setCreatedAt(specificNote.getCreatedAt());
		if (note.getUpdatedAt() != null && note.getCreatedAt() != null
				&& note.getCreatedAt().compareTo(note.getUpdatedAt()) != 0) {
			noteDto.setUpdatedAt(note.getUpdatedAt());
			noteDto.setUpdatedBy(getCollaboratorDto(note.getUpdatedBy()));
		}
		if (specificNote.getLabelSet() != null) {
			Set<Label> labelSet = specificNote.getLabelSet();
			Set<LabelDto> labelDtoSet = labelSet.stream().map(labelItem -> {
				LabelDto labelDto = getLabelDto(labelItem);
				return labelDto;
			}).collect(Collectors.toSet());
			noteDto.setLabelSet(labelDtoSet);
		}
		noteDto.setArchived(specificNote.isArchived());
		noteDto.setPinned(specificNote.isPinned());
		noteDto.setReminder(specificNote.getReminder());
		noteDto.setTrashed(specificNote.isTrashed());
		log.info(NoteUtils.NOTE_CREATED_AND_RETURN, noteDto);
		return noteDto;
	}

	private NoteDto setNoteDtoFromNote(Note note, User user) {
		NoteDto noteDto = new NoteDto();
		noteDto.setTitle(note.getTitle());
		noteDto.setContent(note.getContent());
		setNoteDtoListItemsFromNoteListItems(noteDto, note.getListItems());
		noteDto.setImages(note.getImages());
		noteDto.setCreatedBy(getCollaboratorDto(note.getCreatedBy()));

		if (note.getCollaboratorList() != null) {
			List<User> collaboratorList = note.getCollaboratorList();
			List<CollaboratorDto> collaboratorDtoList = collaboratorList.stream().map(collaboratorItem -> {
				CollaboratorDto collaboratorDto = getCollaboratorDto(collaboratorItem);
				return collaboratorDto;
			}).collect(Collectors.toList());
			noteDto.setCollaboratorList(collaboratorDtoList);
		}
		noteDto.setCommonNoteId(note.getId());
		List<SpecificNote> specificNoteList = note.getSpecificNoteList();
		if (specificNoteList == null) {
			throw new NoteNotFoundException();
		}
		SpecificNote specificNote = specificNoteList.stream().filter(noteItem -> user.equals(noteItem.getUser()))
				.findFirst().orElseThrow(() -> new NoteNotFoundException());
		noteDto.setId(specificNote.getId());
		noteDto.setColor(specificNote.getColor());
		noteDto.setCreatedAt(specificNote.getCreatedAt());
		// null 安全：createdAt 可能在异常数据下为 null，避免 compareTo 触发 NPE
		if (note.getUpdatedAt() != null && note.getCreatedAt() != null
				&& note.getCreatedAt().compareTo(note.getUpdatedAt()) != 0) {
			noteDto.setUpdatedAt(note.getUpdatedAt());
			noteDto.setUpdatedBy(getCollaboratorDto(note.getUpdatedBy()));
		}
		if (specificNote.getLabelSet() != null) {
			Set<Label> labelSet = specificNote.getLabelSet();
			Set<LabelDto> labelDtoSet = labelSet.stream().map(labelItem -> {
				LabelDto labelDto = getLabelDto(labelItem);
				return labelDto;
			}).collect(Collectors.toSet());
			noteDto.setLabelSet(labelDtoSet);
		}
		noteDto.setArchived(specificNote.isArchived());
		noteDto.setPinned(specificNote.isPinned());
		noteDto.setReminder(specificNote.getReminder());
		noteDto.setTrashed(specificNote.isTrashed());
		log.info(NoteUtils.NOTE_CREATED_AND_RETURN, noteDto);
		return noteDto;
	}

	// 分页场景专用：从 SpecificNote 构建 NoteDto，不触发集合懒加载
	private NoteDto setNoteDtoFromSpecificNote(SpecificNote specificNote, User user) {
		Note note = specificNote.getCommonNote();
		NoteDto noteDto = new NoteDto();
		noteDto.setId(specificNote.getId());
		noteDto.setCommonNoteId(note.getId());
		noteDto.setTitle(note.getTitle());
		noteDto.setContent(note.getContent());
		noteDto.setCreatedBy(getCollaboratorDto(note.getCreatedBy()));
		noteDto.setColor(specificNote.getColor());
		noteDto.setCreatedAt(specificNote.getCreatedAt());
		if (note.getUpdatedAt() != null && note.getCreatedAt().compareTo(note.getUpdatedAt()) != 0) {
			noteDto.setUpdatedAt(note.getUpdatedAt());
			// updatedBy 是懒加载，分页 EntityGraph 未加载，安全处理
			try {
				noteDto.setUpdatedBy(note.getUpdatedBy() != null ? getCollaboratorDto(note.getUpdatedBy()) : null);
			} catch (org.hibernate.LazyInitializationException e) {
				noteDto.setUpdatedBy(null);
			}
		}
		noteDto.setArchived(specificNote.isArchived());
		noteDto.setPinned(specificNote.isPinned());
		noteDto.setReminder(specificNote.getReminder());
		noteDto.setTrashed(specificNote.isTrashed());
		noteDto.setFolderId(specificNote.getFolderId());
		// 集合字段留空，由调用方 enrichNoteDtoPage 批量填充
		noteDto.setImages(new ArrayList<>());
		noteDto.setLabelSet(new HashSet<>());
		noteDto.setCollaboratorList(new ArrayList<>());
		noteDto.setListItems(new ArrayList<>());
		return noteDto;
	}

	private void setNoteDtoListItemsFromNoteListItems(NoteDto noteDto, List<ListItems> listItems) {
		if (noteDto.getListItems() == null) {
			noteDto.setListItems(new ArrayList<>());
		}
		final List<ListItemsDto> dtoListItems = noteDto.getListItems();
		if (listItems != null) {
			listItems.forEach(item -> {
				ListItemsDto itemDto = new ListItemsDto();
				itemDto.setContent(item.getContent());
				itemDto.setDone(item.isDone());
				itemDto.setId(item.getId());
				itemDto.setOrderIndex(item.getOrderIndex());
				itemDto.setCreatedAt(item.getCreatedAt());
				itemDto.setUpdatedAt(item.getUpdatedAt());
				dtoListItems.add(itemDto);
			});
		}
	}

	// 步骤 4：移除重复 findByEmail，直接使用传入的 currentUser
	// 步骤 9.3：循环内查询改为批量查询
	// 步骤 9.4：循环内 save 改为 saveAll
	// 注意：private 方法上的 @Transactional 会被 Spring AOP 忽略（无法代理），
	// 此方法依靠调用方（createNewNote/updateExistingNote 等）的 @Transactional 提供事务上下文。
	private Note setNoteFromNoteDto(NoteDto noteDto, Note note, User currentUser) {
		User user = currentUser;
		if (note.getId() != null) {
			note.setUpdatedBy(user);
		} else {
			note.setUpdatedBy(user);
			note.setCreatedBy(user);
		}
		// 差量更新：仅覆盖非 null 字段，避免前端未传字段被覆盖为 null
		if (noteDto.getTitle() != null) {
			note.setTitle(noteDto.getTitle());
		}
		if (noteDto.getContent() != null) {
			note.setContent(noteDto.getContent());
		}
		if (noteDto.getListItems() != null) {
			setNoteListItemsFromNoteDtoListItems(noteDto.getListItems(), note);
		}
		if (noteDto.getImages() != null) {
			note.setImages(noteDto.getImages());
		}
		// 在 save 前记录是否为新笔记，因为 save 后 ID 会被设置（IDENTITY 策略），
		// 导致 note.getId() == null 永远为 false
		boolean isNewNote = note.getId() == null;
		Note mappedNote = noteRepository.save(note);
		if (noteDto.getCollaboratorList() != null) {
			List<CollaboratorDto> collabDtoList = noteDto.getCollaboratorList().stream()
					.filter(collaborator -> !collaborator.getEmail().equals(user.getEmail())).toList();
			List<String> collaboratorEmails = collabDtoList.stream().map(collaborator -> collaborator.getEmail())
					.collect(Collectors.toList());
			Iterable<String> iterableEmails = collaboratorEmails;
			List<User> collaboratorList = userRepository.findAllByEmailIn(iterableEmails);

			// 步骤 9.3：批量查询已存在的协作者，再过滤
			List<Long> existingUserIds = specificNoteRepository
					.findUserIdsByCommonNoteAndUserIn(mappedNote, collaboratorList);
			// 移除角色限制，允许任何角色的用户作为协作者
			List<User> nonExistingCollaboratorList = collaboratorList.stream()
					.filter(c -> !existingUserIds.contains(c.getId()))
					.collect(Collectors.toList());

			// 仅在新建笔记时维护 user.noteList（note_collaborator join table），
			// 更新笔记时条目已存在，重复添加会导致 Duplicate entry 异常
			if (isNewNote) {
				if (user.getNoteList() != null) {
					user.getNoteList().add(mappedNote);
				} else {
					List<Note> noteList = new ArrayList<Note>();
					noteList.add(mappedNote);
					user.setNoteList(noteList);
				}
			}

			// 步骤 9.4：收集后批量 save（nonExistingCollaboratorList 是新协作者，不会重复）
			List<SpecificNote> newSpecificNotes = nonExistingCollaboratorList.stream().map(collaborator -> {
				if (collaborator.getNoteList() != null) {
					collaborator.getNoteList().add(mappedNote);
				} else {
					List<Note> noteList = new ArrayList<Note>();
					noteList.add(mappedNote);
					collaborator.setNoteList(noteList);
				}
				SpecificNote specificNote = new SpecificNote();
				specificNote.setCommonNote(mappedNote);
				specificNote.setUser(collaborator);
				specificNote.setRole(Utils.Role.COLLABORATOR);
				specificNote.setPermission(com.notepartner.enums.Permission.EDIT);
				return specificNote;
			}).collect(Collectors.toList());
			if (!newSpecificNotes.isEmpty()) {
				specificNoteRepository.saveAll(newSpecificNotes);
			}
			if (mappedNote.getCollaboratorList() == null) {
				List<User> userList = new ArrayList<User>();
				userList.addAll(nonExistingCollaboratorList);
				userList.add(user);
				mappedNote.setCollaboratorList(userList);
			} else {
				List<User> collabList = mappedNote.getCollaboratorList();
				collabList.addAll(nonExistingCollaboratorList);

			}
		}
		Note savedNote = noteRepository.save(mappedNote);
		return savedNote;
	}

	private void setNoteListItemsFromNoteDtoListItems(List<ListItemsDto> noteDtoListItems, Note note) {
		if (note.getListItems() == null) {
			note.setListItems(new ArrayList<>());
		}
		final List<ListItems> listItems = note.getListItems();
		if (noteDtoListItems != null) {
			Set<Long> incomingIds = noteDtoListItems.stream()
					.filter(dto -> dto.getId() != null)
					.map(ListItemsDto::getId)
					.collect(Collectors.toSet());

			listItems.removeIf(existing -> existing.getId() != null && !incomingIds.contains(existing.getId()));

			noteDtoListItems.forEach(itemDto -> {
				ListItems item;
				if (itemDto.getId() != null) {
					item = listItems.stream()
							.filter(existing -> existing.getId().equals(itemDto.getId()))
							.findFirst()
							.orElse(new ListItems());
				} else {
					item = new ListItems();
				}
				// 修复 BUG-BE-06：移除存储层 HTML 转义，XSS 防护由前端渲染层负责
				item.setContent(itemDto.getContent());
				item.setDone(itemDto.isDone());
				item.setOrderIndex(itemDto.getOrderIndex());
				item.setCommonNote(note);
				if (!listItems.contains(item)) {
					listItems.add(item);
				}
			});
		}
	}

	// 注意：private 方法上的 @Transactional 会被 Spring AOP 忽略（无法代理），
	// 此方法依靠调用方的 @Transactional 提供事务上下文。
	private Note setSpecificNoteFromNoteDto(NoteDto noteDto, SpecificNote specificNote, User user) {
		Note note = specificNote.getCommonNote();
		if (note == null) {
			note = new Note();
		}
		Note updatedNote = setNoteFromNoteDto(noteDto, note, user);
		specificNote.setColor(noteDto.getColor());
		specificNote.setArchived(noteDto.isArchived());
		if (noteDto.getUpdatedAt() != null) {
			specificNote.setUpdatedAt(noteDto.getUpdatedAt());
		}
		if (noteDto.getCreatedAt() != null) {
			specificNote.setCreatedAt(noteDto.getCreatedAt());
		}
		if (noteDto.getLabelSet() != null) {
			List<Long> labelIds = noteDto.getLabelSet().stream().map(label -> label.getId())
					.collect(Collectors.toList());
			Iterable<Long> iterableIds = labelIds;
			List<Label> labelList = labelRepository.findAllById(iterableIds).stream()
					.filter(label -> label.getUser().getEmail().equals(user.getEmail())).toList();
			if (!labelList.isEmpty()) {
				labelList.stream().forEach(label -> {
					if (label.getNoteList() != null) {
						label.getNoteList().add(specificNote);
					} else {
						List<SpecificNote> noteList = new ArrayList<SpecificNote>();
						noteList.add(specificNote);
						label.setNoteList(noteList);
					}
				});
				if (specificNote.getLabelSet() == null) {
					Set<Label> labelSet = new HashSet<Label>();
					labelSet.addAll(labelList);
					specificNote.setLabelSet(labelSet);
				} else {
					// 先清空再添加，确保 DTO 中不存在的标签被正确移除
					specificNote.getLabelSet().clear();
					specificNote.getLabelSet().addAll(labelList);
				}
			} else {
				// DTO 中标签列表为空时，清空所有标签关联
				if (specificNote.getLabelSet() != null) {
					specificNote.getLabelSet().clear();
				}
			}
		}
		if (specificNote.getRole() == null) {
			specificNote.setRole(Utils.Role.OWNER);
		}
		specificNote.setPinned(noteDto.isPinned());
		specificNote.setReminder(noteDto.getReminder());
		specificNote.setTrashed(noteDto.isTrashed());
		specificNote.setUser(user);
		specificNote.setCommonNote(updatedNote);
		SpecificNote savedSpecificNote = specificNoteRepository.save(specificNote);
		List<SpecificNote> specificNoteList = updatedNote.getSpecificNoteList();
		if (specificNoteList == null) {
			specificNoteList = new ArrayList<>();
			updatedNote.setSpecificNoteList(specificNoteList);
		}
		specificNoteList.add(savedSpecificNote);
		return updatedNote;
	}

	@Transactional(readOnly = true)
	public NoteDto getNoteById(User user, Long id) {
		SpecificNote specificNote = specificNoteRepository.findByIdWithAllDetails(id)
				.orElseThrow(() -> new NoteNotFoundException());
		// 验证用户有权访问此笔记
		verifyNoteOwnership(specificNote, user);
		Note note = specificNote.getCommonNote();
		// 直接传入已找到的 SpecificNote，避免在 setNoteDtoFromNote 中
		// 通过 specificNoteList 重新查找（Hibernate 代理 equals 可能失败）
		NoteDto noteDto = setNoteDtoFromNote(note, specificNote, user);
		return noteDto;
	}

	/**
	 * 检查笔记是否为空（所有内容字段都为空）
	 */
	private boolean isNoteEmpty(NoteDto noteDto) {
		boolean hasTitle = noteDto.getTitle() != null && !noteDto.getTitle().trim().isEmpty();
		boolean hasContent = noteDto.getContent() != null && !noteDto.getContent().trim().isEmpty();
		boolean hasImages = noteDto.getImages() != null && !noteDto.getImages().isEmpty();
		boolean hasLabels = noteDto.getLabelSet() != null && !noteDto.getLabelSet().isEmpty();
		boolean hasCollaborators = noteDto.getCollaboratorList() != null && !noteDto.getCollaboratorList().isEmpty();
		boolean hasListItems = noteDto.getListItems() != null && 
			noteDto.getListItems().stream().anyMatch(item -> item.getContent() != null && !item.getContent().trim().isEmpty());
		
		return !hasTitle && !hasContent && !hasImages && !hasLabels && !hasCollaborators && !hasListItems;
	}

	/**
	 * 验证用户是否有权访问笔记（所有者或协作者）
	 */
	private void verifyNoteOwnership(SpecificNote note, User user) {
		Note commonNote = note.getCommonNote();
		boolean isOwner = note.getUser() != null && note.getUser().getId().equals(user.getId());
		boolean isNoteCreator = commonNote.getCreatedBy() != null && commonNote.getCreatedBy().getId().equals(user.getId());
		if (!isOwner && !isNoteCreator) {
			throw new NoteAccessDeniedException("You do not have permission to access this note");
		}
	}

	/**
	 * 验证用户是否有权编辑笔记（所有者或具有 EDIT 权限的协作者）
	 */
	private void verifyNoteEditPermission(SpecificNote note, User user) {
		Note commonNote = note.getCommonNote();
		boolean isNoteCreator = commonNote.getCreatedBy() != null && commonNote.getCreatedBy().getId().equals(user.getId());
		if (isNoteCreator) {
			return; // 创建者始终有编辑权限
		}
		boolean isOwner = note.getUser() != null && note.getUser().getId().equals(user.getId());
		if (!isOwner) {
			throw new NoteAccessDeniedException("您没有权限访问此笔记");
		}
		// 协作者需要检查 permission 字段
		if (note.getPermission() == com.notepartner.enums.Permission.READ_ONLY) {
			throw new NoteAccessDeniedException("您对此笔记只有只读权限，无法执行此操作");
		}
	}

	/**
	 * 验证用户是否为笔记的所有者（仅所有者可执行管理操作）
	 */
	private void verifyNoteCreator(SpecificNote note, User user) {
		Note commonNote = note.getCommonNote();
		boolean isNoteCreator = commonNote.getCreatedBy() != null && commonNote.getCreatedBy().getId().equals(user.getId());
		if (!isNoteCreator) {
			throw new NoteAccessDeniedException("仅笔记创建者可以执行此操作");
		}
	}

	/**
	 * 验证笔记未处于归档状态（归档笔记为只读，禁止编辑/删除）
	 */
	private void verifyNoteNotArchived(SpecificNote note) {
		if (note.isArchived()) {
			throw new NoteAccessDeniedException("归档笔记为只读状态，禁止编辑、删除或内容更改操作");
		}
	}

	/**
	 * 公开方法：验证用户对指定笔记的编辑权限
	 * 供外部控制器（如 VersionController）调用
	 */
	public void checkNoteEditPermission(Long noteId, User user) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		verifyNoteEditPermission(note, user);
	}

	/**
	 * 广播协作者变更事件到 WebSocket，通知所有正在查看此笔记的用户实时更新协作者列表
	 * @param commonNoteId 笔记的公共ID
	 * @param eventType 事件类型：collaborator_added / collaborator_removed
	 * @param collaborator 受影响的协作者
	 * @param operator 执行操作的用户
	 */
	private void broadcastCollaboratorChange(Long commonNoteId, String eventType, User collaborator, User operator) {
		try {
			Map<String, Object> payload = new HashMap<>();
			payload.put("type", eventType);
			payload.put("noteId", commonNoteId.toString());
			payload.put("collaboratorId", collaborator.getId().toString());
			payload.put("collaboratorEmail", collaborator.getEmail());
			payload.put("collaboratorName", collaborator.getFullName());
			payload.put("collaboratorProfilePicture", collaborator.getProfilePicture());
			payload.put("operatorId", operator.getId().toString());
			payload.put("operatorName", operator.getFullName());
			payload.put("timestamp", LocalDateTime.now().toString());
			messagingTemplate.convertAndSend("/topic/note/" + commonNoteId + "/presence", payload);
			log.info("广播协作者变更事件: noteId={}, event={}, collaborator={}, operator={}",
					commonNoteId, eventType, collaborator.getEmail(), operator.getEmail());
		} catch (Exception ex) {
			log.error("广播协作者变更事件失败: noteId={}, event={}", commonNoteId, eventType, ex);
		}
	}

	/**
	 * 移动笔记到文件夹（用户端接口）
	 * @param user 当前用户
	 * @param noteId 笔记ID
	 * @param folderId 目标文件夹ID（null表示移出文件夹）
	 */
	@Transactional
	public void moveNoteToFolder(User user, Long noteId, Long folderId) {
		// 验证用户对象有效性
		if (user == null) {
			throw new UserNotFoundException("用户未登录");
		}
		if (user.getId() == null) {
			throw new UserNotFoundException("用户ID无效");
		}

		// 获取笔记
		Note commonNote = noteRepository.findById(noteId)
				.orElseThrow(() -> new NoteNotFoundException("笔记不存在: " + noteId));

		// 获取用户的SpecificNote
		SpecificNote specificNote = specificNoteRepository.findByCommonNoteAndUser(commonNote, user);
		if (specificNote == null) {
			throw new NoteNotFoundException("您没有权限访问此笔记");
		}

		// 如果指定了文件夹，验证文件夹存在且属于当前用户
		if (folderId != null) {
			NoteFolder folder = noteFolderRepository.findById(folderId)
					.orElseThrow(() -> new IllegalArgumentException("文件夹不存在"));
			if (!folder.getUser().getId().equals(user.getId())) {
				throw new IllegalArgumentException("无权访问该文件夹");
			}
		}

		// 更新folderId
		specificNote.setFolderId(folderId);
		specificNoteRepository.save(specificNote);

		log.info("笔记移动成功: noteId={}, userId={}, folderId={}", noteId, user.getId(), folderId);
	}

}
