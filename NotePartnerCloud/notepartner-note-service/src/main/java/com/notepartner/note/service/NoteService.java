package com.notepartner.note.service;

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

import com.notepartner.note.dto.CollaboratorDto;
import com.notepartner.note.dto.ColorUpdateDto;
import com.notepartner.note.dto.LabelDto;
import com.notepartner.note.dto.ListItemsDto;
import com.notepartner.note.dto.NoteDto;
import com.notepartner.note.dto.NoteListDto;
import com.notepartner.note.entity.Label;
import com.notepartner.note.entity.ListItems;
import com.notepartner.note.entity.Note;
import com.notepartner.note.entity.NoteFolder;
import com.notepartner.note.entity.SpecificNote;
import com.notepartner.note.entity.User;
import com.notepartner.note.exceptions.labels.LabelNotDeletedException;
import com.notepartner.note.exceptions.labels.LabelNotFoundException;
import com.notepartner.note.exceptions.notes.CollaboratorAlreadyExistException;
import com.notepartner.note.exceptions.notes.CollaboratorDoesNotExistException;
import com.notepartner.note.exceptions.notes.CollaboratorNotDeletedException;
import com.notepartner.note.exceptions.notes.NoteNotDeletedException;
import com.notepartner.note.exceptions.notes.NoteNotFoundException;
import com.notepartner.note.exceptions.notes.NoteNotPersistedException;
import com.notepartner.note.exceptions.notes.NoteNotUpdatedException;
import com.notepartner.note.exceptions.notes.NotesNotFoundException;
import com.notepartner.note.exceptions.users.UserNotFoundException;
import com.notepartner.note.exceptions.notes.NoteAccessDeniedException;
import com.notepartner.note.repository.LabelRepository;
import com.notepartner.note.repository.ListItemsRepository;
import com.notepartner.note.repository.NoteFolderRepository;
import com.notepartner.note.repository.NoteRepository;
import com.notepartner.note.repository.SpecificNoteRepository;

import com.notepartner.note.enums.Permission;
import com.notepartner.common.result.R;
import com.notepartner.note.feign.UserFeignClient;
import com.notepartner.note.dto.UserResponseDto;
import com.notepartner.note.utility.NoteUtils;
import com.notepartner.note.utility.ResponseErrorUtils;
import com.notepartner.note.utility.Utils;

import jakarta.persistence.EntityManager;
import org.springframework.transaction.annotation.Transactional;
import io.seata.spring.annotation.GlobalTransactional;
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
	private UserFeignClient userFeignClient;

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

	@GlobalTransactional(name = "createNewNote", rollbackFor = Exception.class)
	@Transactional
	public NoteDto createNewNote(NoteDto noteDto, User user) {
		// 验证用户对象有效性
		if (user == null) {
			throw new UserNotFoundException("用户未登录");
		}
		if (user.getId() == null) {
			throw new UserNotFoundException("用户ID无效");
		}
		
		// 用户对象已通过 UserRepository 获取，是持久化对象，无需 merge
		// 直接使用 user 对象，避免 Seata 分布式事务中 merge 失败的问题

		// 验证笔记内容：标题、内容、图片、标签、协作者、待办项至少有一个非空
		if (isNoteEmpty(noteDto)) {
			throw new NoteNotPersistedException("笔记内容不能为空：标题、内容、图片、标签、协作者或待办项至少需要一个");
		}

		// 修复 BUG-BE-06：移除存储层 HTML 转义，XSS 防护应由前端渲染层负责
		// （React 默认对插值内容进行转义）。存储转义会导致数据被双重转义，污染原始内容。

		try {
			SpecificNote specificNote = new SpecificNote();
			Note savedNote = setSpecificNoteFromNoteDto(noteDto, specificNote, user);
			log.info(NoteUtils.NOTE_PERSIST_SUCCESS, savedNote);
			return setNoteDtoFromNote(savedNote, user);
		} catch (Exception ex) {
			log.error(NoteUtils.NOTE_PERSIST_ERROR, new NoteNotPersistedException(ex.getMessage()));
			throw new NoteNotPersistedException(ex.getMessage());
		}
	}

	@GlobalTransactional(name = "updateExistingNote", rollbackFor = Exception.class)
	@Transactional
	public NoteDto updateExistingNote(NoteDto noteDto, User user) {
		// 验证用户对象有效性
		if (user == null) {
			throw new UserNotFoundException("用户未登录");
		}
		if (user.getId() == null) {
			throw new UserNotFoundException("用户ID无效");
		}
		
		// 用户对象已通过 UserRepository 获取，是持久化对象，无需 merge
		// 直接使用 user 对象，避免 Seata 分布式事务中 merge 失败的问题

		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteDto.getId())
				.orElseThrow(() -> new NoteNotFoundException());

		// 验证用户有权编辑此笔记
		verifyNoteEditPermission(note, user);

		// 验证笔记未归档（归档笔记为只读）
		verifyNoteNotArchived(note);

		// 验证笔记内容：标题、内容、图片、标签、协作者、待办项至少有一个非空
		if (isNoteEmpty(noteDto)) {
			throw new NoteNotUpdatedException("笔记内容不能为空：标题、内容、图片、标签、协作者或待办项至少需要一个");
		}

		// 修复 BUG-BE-06：移除存储层 HTML 转义，XSS 防护应由前端渲染层负责

		try {
			// 步骤 3：更新前保存版本快照
			versionService.saveVersion(note, user.getId(), "用户编辑");
			
			Note savedNote = setSpecificNoteFromNoteDto(noteDto, note, user);
			log.info(NoteUtils.NOTE_UPDATE_SUCCESS, savedNote);
			return setNoteDtoFromNote(savedNote, user);
		} catch (Exception ex) {
			log.error(NoteUtils.NOTE_UPDATE_ERROR, ex.getMessage(), ex);
			throw new NoteNotUpdatedException(ex.getMessage(), ex);
		}
	}

	/**
	 * 按 commonNoteId 更新笔记内容（仅供协作服务内部调用，仅更新 content 字段）
	 */
	@Transactional
	public void updateCommonNoteContent(User user, Long commonNoteId, String content) {
		SpecificNote specificNote = specificNoteRepository.findByCommonNoteIdAndUserId(commonNoteId, user.getId());
		if (specificNote == null || specificNote.isArchived()) {
			throw new NoteAccessDeniedException("无权限编辑该笔记");
		}
		verifyNoteEditPermission(specificNote, user);
		Note commonNote = specificNote.getCommonNote();
		commonNote.setContent(content);
		noteRepository.save(commonNote);
	}

	/**
	 * 按 commonNoteId 获取笔记内容（仅供协作服务内部调用，用于服务端 Yjs 文档初始化）
	 */
	@Transactional(readOnly = true)
	public String getCommonNoteContent(Long commonNoteId) {
		return noteRepository.findById(commonNoteId)
				.map(Note::getContent)
				.orElse(null);
	}

	@GlobalTransactional(name = "addCollaboratorToNote", rollbackFor = Exception.class)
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

		// 使用Feign客户端获取协作者信息
		UserResponseDto collaboratorDto = extractUser(userFeignClient.getUserByEmail(collaboratorEmail));
		if (collaboratorDto == null) {
			throw new CollaboratorDoesNotExistException(
					ResponseErrorUtils.COLLABORATOR_DOES_NOT_EXIST_ERROR.getMessage());
		}

		// 将DTO转换为实体（注意：这是临时方案，后续应重构为使用DTO）
		User collaborator = new User();
		collaborator.setId(collaboratorDto.getId());
		collaborator.setEmail(collaboratorDto.getEmail());
		collaborator.setFullName(collaboratorDto.getFullName());

		// 移除角色限制，允许任何角色的用户作为协作者

		Note commonNote = note.getCommonNote();

		// 不允许将笔记 owner 添加为协作者
		if (commonNote.getCreatedById() != null && commonNote.getCreatedById().equals(collaboratorDto.getId())) {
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

		// 修改 OWNING 端 (collaboratorIds) 维护联合表
		// Note.collaboratorIds 是 @ElementCollection，直接修改即可更新 note_collaborator 表
		if (commonNote.getCollaboratorIds() == null) {
			commonNote.setCollaboratorIds(new ArrayList<>());
		}
		if (!commonNote.getCollaboratorIds().contains(collaboratorDto.getId())) {
			commonNote.getCollaboratorIds().add(collaboratorDto.getId());
		}

		try {
			SpecificNote specificNote = new SpecificNote();
			specificNote.setCommonNote(commonNote);
			specificNote.setUserId(collaboratorDto.getId());
			specificNote.setRole(Utils.Role.COLLABORATOR);
			specificNote.setPermission(Permission.EDIT);
			List<SpecificNote> specificNoteList = commonNote.getSpecificNoteList();
			if (specificNoteList == null) {
				specificNoteList = new ArrayList<>();
			}
			specificNoteList.add(specificNote);
			commonNote.setSpecificNoteList(specificNoteList);
			Note savedNote = noteRepository.save(commonNote);
			log.info(NoteUtils.NOTE_UPDATE_SUCCESS, savedNote);
			return setNoteDtoFromNote(savedNote, user);
		} catch (Exception ex) {
			log.error(NoteUtils.NOTE_UPDATE_ERROR, ex.getMessage(), ex);
			throw new NoteNotUpdatedException(ex.getMessage(), ex);
		}
	}

	@GlobalTransactional(name = "deleteCollaboratorFromNote", rollbackFor = Exception.class)
	@Transactional
	public NoteDto deleteCollaboratorFromNote(User user, Long noteId, String collaboratorEmail) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		
		// 验证用户为笔记创建者（仅创建者可删除协作者）
		verifyNoteCreator(note, user);

		// 验证笔记未归档（归档笔记为只读）
		verifyNoteNotArchived(note);
		
		// 使用Feign客户端获取协作者信息
		UserResponseDto collaboratorDto = extractUser(userFeignClient.getUserByEmail(collaboratorEmail));
		if (collaboratorDto == null) {
			throw new CollaboratorDoesNotExistException(
					ResponseErrorUtils.COLLABORATOR_DOES_NOT_EXIST_ERROR.getMessage());
		}

		// 将DTO转换为实体（注意：这是临时方案，后续应重构为使用DTO）
		User collaborator = new User();
		collaborator.setId(collaboratorDto.getId());
		collaborator.setEmail(collaboratorDto.getEmail());
		collaborator.setFullName(collaboratorDto.getFullName());
		Note commonNote = note.getCommonNote();

		// 从 collaboratorIds 中移除协作者
		if (commonNote.getCollaboratorIds() != null) {
			commonNote.getCollaboratorIds().removeIf(id -> id.equals(collaboratorDto.getId()));
		}

		// Delete collaborator's SpecificNote and join table entries
		SpecificNote collabNote = specificNoteRepository.findByCommonNoteIdAndUserId(commonNote.getId(), collaboratorDto.getId());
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

		log.info(NoteUtils.COLLABORATOR_DELETE_SUCCESS, collaboratorDto.getId());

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

	/**
	 * 批量删除标签关联（供 label-service 通过 Feign 调用）
	 * 当标签被删除时，清理所有使用该标签的笔记关联
	 */
	@Transactional
	public void deleteLabelAssociations(Long labelId) {
		try {
			int deleted = specificNoteRepository.deleteLabelsFromLabelNote(labelId);
			log.info("删除标签关联成功: labelId={}, 影响{}条记录", labelId, deleted);
		} catch (Exception ex) {
			log.error("删除标签关联失败: labelId={}", labelId, ex);
			throw new LabelNotDeletedException(ex.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public List<NoteDto> getAllNotesForUser(User user) {
		try {
			List<SpecificNote> noteList = specificNoteRepository.findAllByUserIdOrderByCommonNoteCreatedAtDesc(user.getId());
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
					.findAllByUserIdAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(user.getId());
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
		List<Object[]> results = specificNoteRepository.findNoteIdAndLabelIdByUserId(user.getId());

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
			List<SpecificNote> noteList = specificNoteRepository.findByUserIdAndLabelId(user.getId(), labelId);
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
					.findAllByUserIdAndIsTrashedTrueOrderByUpdatedAtDesc(user.getId());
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
					.findAllByUserIdAndIsArchivedTrueOrderByCommonNoteUpdatedAtDesc(user.getId());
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
					.findAllByUserIdAndReminderNotNullOrderByCommonNoteCreatedAtDesc(user.getId());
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
				.findAllByUserIdAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(user.getId(), pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	@Transactional(readOnly = true)
	public Page<NoteDto> getAllTrashedNotes(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserIdAndIsTrashedTrueOrderByUpdatedAtDesc(user.getId(), pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	@Transactional(readOnly = true)
	public Page<NoteDto> getAllArchivedNotes(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserIdAndIsArchivedTrueOrderByCommonNoteUpdatedAtDesc(user.getId(), pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	@Transactional(readOnly = true)
	public Page<NoteDto> getNotesByUserAndLabelId(User user, Long labelId, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserIdAndLabelId(user.getId(), labelId, pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	@Transactional(readOnly = true)
	public Page<NoteDto> getAllNotesByReminder(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserIdAndReminderNotNullOrderByCommonNoteCreatedAtDesc(user.getId(), pageable);
		return enrichNoteDtoPage(notePage, user);
	}

	// ========== 步骤 7：轻量级列表 DTO（NoteListDto）==========

	@Transactional(readOnly = true)
	public Page<NoteListDto> getAllNoteListForUser(User user, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		Page<SpecificNote> notePage = specificNoteRepository
				.findAllByUserIdAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(user.getId(), pageable);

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
				.reminder(specificNote.getReminder())
				.createdBy(resolveFullName(note.getCreatedById()))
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
				noteRepository.findCollaboratorIdsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> getCollaboratorDtoById((Long) row[1]), Collectors.toList())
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

	/**
	 * 分页场景：从 Common Note 列表构建 DTO，并批量填充用户视角的 SpecificNote 数据。
	 * 用于按 folderId 查询等直接返回 Note 的场景。
	 */
	private Page<NoteDto> enrichNoteDtoPageFromNotes(Page<Note> notePage, User user) {
		List<Note> notes = notePage.getContent();
		List<Long> commonNoteIds = notes.stream().map(Note::getId).collect(Collectors.toList());

		// 批量查询当前用户的 SpecificNote
		Map<Long, SpecificNote> specificNoteMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				specificNoteRepository.findAllByCommonNoteIdIn(commonNoteIds).stream()
						.filter(sn -> user.getId().equals(sn.getUserId()))
						.collect(Collectors.toMap(sn -> sn.getCommonNote().getId(), sn -> sn, (a, b) -> a));

		List<Long> specificNoteIds = new ArrayList<>(specificNoteMap.values().stream()
				.map(SpecificNote::getId).collect(Collectors.toList()));

		Map<Long, Set<LabelDto>> labelsMap = specificNoteIds.isEmpty() ? Collections.emptyMap() :
				specificNoteRepository.findLabelsBySpecificNoteIds(specificNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> getLabelDto((Label) row[1]), Collectors.toSet())
						));
		Map<Long, List<CollaboratorDto>> collabsMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.findCollaboratorIdsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> getCollaboratorDtoById((Long) row[1]), Collectors.toList())
						));
		Map<Long, List<ListItemsDto>> listItemsMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.findListItemsByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> toListItemsDto((ListItems) row[1]), Collectors.toList())
						));
		Map<Long, List<String>> imagesMap = commonNoteIds.isEmpty() ? Collections.emptyMap() :
				noteRepository.findImagesByNoteIds(commonNoteIds).stream()
						.collect(Collectors.groupingBy(
								row -> (Long) row[0],
								Collectors.mapping(row -> (String) row[1], Collectors.toList())
						));

		return notePage.map(note -> {
			SpecificNote specificNote = specificNoteMap.get(note.getId());
			if (specificNote == null) {
				// 理论上 folder 查询已限定用户，兜底返回空 SpecificNote
				specificNote = new SpecificNote();
				specificNote.setCommonNote(note);
				specificNote.setUserId(user.getId());
			}
			NoteDto dto = setNoteDtoFromSpecificNote(specificNote, user);
			dto.setLabelSet(labelsMap.getOrDefault(specificNote.getId(), new HashSet<>()));
			dto.setCollaboratorList(collabsMap.getOrDefault(note.getId(), new ArrayList<>()));
			dto.setListItems(listItemsMap.getOrDefault(note.getId(), new ArrayList<>()));
			dto.setImages(imagesMap.getOrDefault(note.getId(), new ArrayList<>()));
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
			// 关键修复：CommonFields 未配置 @LastModifiedBy 审计，updatedById 不会被自动填充。
			// 必须手动设置，否则 setNoteDtoFromNote 中 getCollaboratorDtoById(note.getUpdatedById())
			// 会因 updatedById 为 null 触发 NullPointerException（NPE 的 getMessage() 返回 null，
			// 导致异常消息为 null，难以排查）。
			commonNote.setUpdatedById(user.getId());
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
			List<SpecificNote> noteList = specificNoteRepository.findAllByCommonNoteId(commonNote.getId());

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

	// ========== 微服务架构辅助方法 ==========

	/**
	 * 根据用户ID通过 Feign 调用解析用户信息，构建本地 User 实体副本
	 */
	private User buildLocalUser(UserResponseDto dto) {
		if (dto == null) return null;
		return User.builder()
				.id(dto.getId())
				.fullName(dto.getFullName())
				.email(dto.getEmail())
				.profilePicture(dto.getProfilePicture())
				.build();
	}

	/**
	 * 从统一响应 R 中提取单个用户信息
	 */
	private UserResponseDto extractUser(R<UserResponseDto> response) {
		if (response == null || !response.isSuccess()) {
			return null;
		}
		return response.getObject();
	}

	/**
	 * 从统一响应 R 中提取批量用户信息
	 */
	private List<UserResponseDto> extractUsers(R<List<UserResponseDto>> response) {
		if (response == null || !response.isSuccess() || response.getObject() == null) {
			return Collections.emptyList();
		}
		return response.getObject();
	}

	/**
	 * 根据用户ID通过 Feign 获取 CollaboratorDto
	 */
	private CollaboratorDto getCollaboratorDtoById(Long userId) {
		if (userId == null) return null;
		try {
			UserResponseDto dto = extractUser(userFeignClient.getUserById(userId));
			if (dto == null) return null;
			CollaboratorDto collaboratorDto = new CollaboratorDto();
			collaboratorDto.setId(dto.getId());
			collaboratorDto.setName(dto.getFullName());
			collaboratorDto.setEmail(dto.getEmail());
			collaboratorDto.setProfilePicture(dto.getProfilePicture());
			return collaboratorDto;
		} catch (Exception e) {
			log.warn("无法通过Feign解析用户信息: userId={}", userId, e);
			return null;
		}
	}

	/**
	 * 根据用户ID解析全名
	 */
	private String resolveFullName(Long userId) {
		if (userId == null) return "未知";
		CollaboratorDto dto = getCollaboratorDtoById(userId);
		return dto != null && dto.getName() != null ? dto.getName() : "未知";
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
		noteDto.setCreatedBy(getCollaboratorDtoById(note.getCreatedById()));

		if (note.getCollaboratorIds() != null) {
			List<CollaboratorDto> collaboratorDtoList = note.getCollaboratorIds().stream().map(id -> {
				return getCollaboratorDtoById(id);
			}).filter(dto -> dto != null).collect(Collectors.toList());
			noteDto.setCollaboratorList(collaboratorDtoList);
		}

		noteDto.setId(specificNote.getId());
		noteDto.setCommonNoteId(note.getId());
		noteDto.setColor(specificNote.getColor());
		noteDto.setCreatedAt(specificNote.getCreatedAt());
		if (note.getUpdatedAt() != null && note.getCreatedAt() != null
				&& note.getCreatedAt().compareTo(note.getUpdatedAt()) != 0) {
			noteDto.setUpdatedAt(note.getUpdatedAt());
			noteDto.setUpdatedBy(getCollaboratorDtoById(note.getUpdatedById()));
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
		noteDto.setFolderId(note.getFolderId());
		log.info(NoteUtils.NOTE_CREATED_AND_RETURN, noteDto);
		return noteDto;
	}

	private NoteDto setNoteDtoFromNote(Note note, User user) {
		NoteDto noteDto = new NoteDto();
		noteDto.setTitle(note.getTitle());
		noteDto.setContent(note.getContent());
		setNoteDtoListItemsFromNoteListItems(noteDto, note.getListItems());
		noteDto.setImages(note.getImages());
		noteDto.setCreatedBy(getCollaboratorDtoById(note.getCreatedById()));

		if (note.getCollaboratorIds() != null) {
			List<CollaboratorDto> collaboratorDtoList = note.getCollaboratorIds().stream().map(id -> {
				return getCollaboratorDtoById(id);
			}).filter(dto -> dto != null).collect(Collectors.toList());
			noteDto.setCollaboratorList(collaboratorDtoList);
		}
		noteDto.setCommonNoteId(note.getId());
		List<SpecificNote> specificNoteList = note.getSpecificNoteList();
		if (specificNoteList == null) {
			throw new NoteNotFoundException();
		}
		SpecificNote specificNote = specificNoteList.stream().filter(noteItem -> user.getId().equals(noteItem.getUserId()))
				.findFirst().orElseThrow(() -> new NoteNotFoundException());
		noteDto.setId(specificNote.getId());
		noteDto.setColor(specificNote.getColor());
		noteDto.setCreatedAt(specificNote.getCreatedAt());
		// null 安全：createdAt 可能在异常数据下为 null，避免 compareTo 触发 NPE
		if (note.getUpdatedAt() != null && note.getCreatedAt() != null
				&& note.getCreatedAt().compareTo(note.getUpdatedAt()) != 0) {
			noteDto.setUpdatedAt(note.getUpdatedAt());
			noteDto.setUpdatedBy(getCollaboratorDtoById(note.getUpdatedById()));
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
		noteDto.setFolderId(note.getFolderId());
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
		noteDto.setCreatedBy(getCollaboratorDtoById(note.getCreatedById()));
		noteDto.setColor(specificNote.getColor());
		noteDto.setCreatedAt(specificNote.getCreatedAt());
		if (note.getUpdatedAt() != null && note.getCreatedAt().compareTo(note.getUpdatedAt()) != 0) {
			noteDto.setUpdatedAt(note.getUpdatedAt());
			noteDto.setUpdatedBy(getCollaboratorDtoById(note.getUpdatedById()));
		}
		noteDto.setArchived(specificNote.isArchived());
		noteDto.setPinned(specificNote.isPinned());
		noteDto.setReminder(specificNote.getReminder());
		noteDto.setTrashed(specificNote.isTrashed());
		noteDto.setFolderId(note.getFolderId());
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
			note.setUpdatedById(user.getId());
		} else {
			note.setUpdatedById(user.getId());
			note.setCreatedById(user.getId());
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
		// 目录归属：允许通过 DTO 设置或清空 folderId
		if (noteDto.getFolderId() != null) {
			note.setFolderId(noteDto.getFolderId());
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
			// 使用Feign客户端逐个获取用户（临时方案，后续应优化为批量Feign调用）
			List<UserResponseDto> collaboratorDtos = new ArrayList<>();
			List<Long> collaboratorIds = new ArrayList<>();
			for (String email : collaboratorEmails) {
				UserResponseDto userDto = extractUser(userFeignClient.getUserByEmail(email));
				if (userDto != null) {
					collaboratorDtos.add(userDto);
					collaboratorIds.add(userDto.getId());
				}
			}

			// 步骤 9.3：批量查询已存在的协作者，再过滤
			List<Long> existingUserIds = specificNoteRepository
					.findUserIdsByCommonNoteIdAndUserIds(mappedNote.getId(), collaboratorIds);
			// 移除角色限制，允许任何角色的用户作为协作者
			List<UserResponseDto> nonExistingCollaboratorDtos = collaboratorDtos.stream()
					.filter(c -> !existingUserIds.contains(c.getId()))
					.collect(Collectors.toList());

			// 仅在新建笔记时将创建者添加到 collaboratorIds
			if (isNewNote) {
				if (mappedNote.getCollaboratorIds() == null) {
					mappedNote.setCollaboratorIds(new ArrayList<>());
				}
				if (!mappedNote.getCollaboratorIds().contains(user.getId())) {
					mappedNote.getCollaboratorIds().add(user.getId());
				}
			}

			// 步骤 9.4：收集后批量 save（nonExistingCollaboratorDtos 是新协作者，不会重复）
			List<SpecificNote> newSpecificNotes = nonExistingCollaboratorDtos.stream().map(collabDto -> {
				SpecificNote specificNote = new SpecificNote();
				specificNote.setCommonNote(mappedNote);
				specificNote.setUserId(collabDto.getId());
				specificNote.setRole(Utils.Role.COLLABORATOR);
				specificNote.setPermission(Permission.EDIT);
				return specificNote;
			}).collect(Collectors.toList());
			if (!newSpecificNotes.isEmpty()) {
				specificNoteRepository.saveAll(newSpecificNotes);
			}
			// 更新 collaboratorIds（@ElementCollection）
			if (mappedNote.getCollaboratorIds() == null) {
				mappedNote.setCollaboratorIds(new ArrayList<>());
			}
			for (Long newId : collaboratorIds) {
				if (!mappedNote.getCollaboratorIds().contains(newId)) {
					mappedNote.getCollaboratorIds().add(newId);
				}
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
		specificNote.setUserId(user.getId());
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
	 * 校验用户是否有权限编辑指定笔记（commonNoteId）
	 * 供协作服务内部调用，不抛异常，仅返回布尔值
	 */
	@Transactional(readOnly = true)
	public boolean canEditNote(User user, Long commonNoteId) {
		try {
			SpecificNote specificNote = specificNoteRepository.findByCommonNoteIdAndUserId(commonNoteId, user.getId());
			if (specificNote == null) {
				return false;
			}
			if (specificNote.isArchived()) {
				return false;
			}
			verifyNoteEditPermission(specificNote, user);
			return true;
		} catch (NoteAccessDeniedException e) {
			return false;
		}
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
		boolean isOwner = note.getUserId() != null && note.getUserId().equals(user.getId());
		boolean isNoteCreator = commonNote.getCreatedById() != null && commonNote.getCreatedById().equals(user.getId());
		if (!isOwner && !isNoteCreator) {
			throw new NoteAccessDeniedException("You do not have permission to access this note");
		}
	}

	/**
	 * 验证用户是否有权编辑笔记（所有者或具有 EDIT 权限的协作者）
	 */
	private void verifyNoteEditPermission(SpecificNote note, User user) {
		Note commonNote = note.getCommonNote();
		boolean isNoteCreator = commonNote.getCreatedById() != null && commonNote.getCreatedById().equals(user.getId());
		if (isNoteCreator) {
			return; // 创建者始终有编辑权限
		}
		boolean isOwner = note.getUserId() != null && note.getUserId().equals(user.getId());
		if (!isOwner) {
			throw new NoteAccessDeniedException("您没有权限访问此笔记");
		}
		// 协作者需要检查 permission 字段
		if (note.getPermission() == Permission.READ_ONLY) {
			throw new NoteAccessDeniedException("您对此笔记只有只读权限，无法执行此操作");
		}
	}

	/**
	 * 验证用户是否为笔记的所有者（仅所有者可执行管理操作）
	 * 兼容旧数据：若 note.created_by_id 为空，则以当前 SpecificNote 的拥有者作为创建者
	 */
	private void verifyNoteCreator(SpecificNote note, User user) {
		Note commonNote = note.getCommonNote();
		Long creatorId = commonNote.getCreatedById();
		if (creatorId != null && creatorId.equals(user.getId())) {
			return;
		}
		if (creatorId == null) {
			boolean isOwner = note.getUserId() != null && note.getUserId().equals(user.getId());
			if (isOwner) {
				return;
			}
		}
		throw new NoteAccessDeniedException("仅笔记创建者可以执行此操作");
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
	 * 用户端：获取指定目录下的笔记（分页）
	 */
	@Transactional(readOnly = true)
	public Page<NoteDto> getNotesByFolderId(User user, Long folderId, int page, int size) {
		Pageable pageable = PageRequest.of(page, size);
		if (!noteFolderRepository.existsByIdAndUserId(folderId, user.getId())) {
			throw new NoteNotFoundException("目录不存在或无权限");
		}
		Page<Note> notePage = noteRepository.findByUserIdAndFolderId(user.getId(), folderId, pageable);
		return enrichNoteDtoPageFromNotes(notePage, user);
	}

	/**
	 * 用户端：移动笔记到指定目录
	 */
	@Transactional
	public NoteDto moveNoteToFolder(User user, Long noteId, Long folderId) {
		SpecificNote note = specificNoteRepository.findByIdWithAllDetails(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		verifyNoteEditPermission(note, user);
		verifyNoteNotArchived(note);
		if (folderId != null && !noteFolderRepository.existsByIdAndUserId(folderId, user.getId())) {
			throw new NoteNotFoundException("目录不存在或无权限");
		}
		note.getCommonNote().setFolderId(folderId);
		Note savedNote = noteRepository.save(note.getCommonNote());
		return setNoteDtoFromNote(savedNote, user);
	}

	// ==================== 管理端方法（admin-service 调用）====================

	/** 允许的排序字段白名单 */
	private static final java.util.Set<String> ALLOWED_NOTE_SORT_FIELDS = java.util.Set.of(
			"id", "title", "createdAt", "updatedAt", "createdById"
	);

	/**
	 * 管理端：构建 Pageable（排序字段白名单校验）
	 */
	private Pageable buildAdminPageable(int page, int size, String sortBy, String sortOrder) {
		if (!ALLOWED_NOTE_SORT_FIELDS.contains(sortBy)) {
			sortBy = "createdAt";
		}
		org.springframework.data.domain.Sort sort = "asc".equalsIgnoreCase(sortOrder)
				? org.springframework.data.domain.Sort.by(sortBy).ascending()
				: org.springframework.data.domain.Sort.by(sortBy).descending();
		return PageRequest.of(page, size, sort);
	}

	/**
     * 管理端：将 Note 转换为 Map（用于 admin-service 消费）
     */
    private Map<String, Object> convertNoteToMap(Note note) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", note.getId());
        map.put("title", note.getTitle());
        map.put("content", note.getContent());
        if (note.getContent() != null) {
            map.put("contentPreview", note.getContent().length() > 200
                    ? note.getContent().substring(0, 200) + "..." : note.getContent());
        }
        map.put("createdById", note.getCreatedById());
        map.put("createdAt", note.getCreatedAt());
        map.put("updatedAt", note.getUpdatedAt());
        map.put("isTrashed", note.isTrashed());
        map.put("trashedAt", note.getTrashedAt());
        map.put("isArchived", note.isArchived());
        map.put("archivedAt", note.getArchivedAt());
        map.put("collaboratorCount", note.getCollaboratorIds() != null ? note.getCollaboratorIds().size() : 0);
        map.put("imageCount", note.getImages() != null ? note.getImages().size() : 0);
        map.put("createdBy", "未知");
        map.put("labelCount", 0);
        map.put("labelNames", new ArrayList<String>());
        map.put("reviewStatus", note.getReviewStatus() != null ? note.getReviewStatus() : "pending");
        map.put("folderId", note.getFolderId());
        map.put("folderName", "");
        map.put("folderPath", "");
        return map;
    }

    /**
     * 管理端：批量补充笔记列表的创建者姓名和标签数量
     */
    private void enrichNoteMaps(List<Map<String, Object>> noteMaps) {
        if (noteMaps == null || noteMaps.isEmpty()) {
            return;
        }

        // 收集创建者ID、笔记ID和目录ID
        Set<Long> creatorIds = new HashSet<>();
        List<Long> noteIds = new ArrayList<>();
        Set<Long> folderIds = new HashSet<>();
        for (Map<String, Object> map : noteMaps) {
            Object createdById = map.get("createdById");
            if (createdById instanceof Number) {
                creatorIds.add(((Number) createdById).longValue());
            }
            Object noteId = map.get("id");
            if (noteId instanceof Number) {
                noteIds.add(((Number) noteId).longValue());
            }
            Object folderId = map.get("folderId");
            if (folderId instanceof Number) {
                folderIds.add(((Number) folderId).longValue());
            }
        }

        // 批量查询创建者姓名
        Map<Long, String> creatorNameMap = new HashMap<>();
        if (!creatorIds.isEmpty()) {
            try {
                R<List<com.notepartner.note.dto.UserResponseDto>> response = userFeignClient.getUsersByIds(new ArrayList<>(creatorIds));
                if (response != null && response.getObject() != null) {
                    for (com.notepartner.note.dto.UserResponseDto user : response.getObject()) {
                        if (user != null && user.getId() != null) {
                            creatorNameMap.put(user.getId(),
                                    user.getFullName() != null && !user.getFullName().isBlank()
                                            ? user.getFullName() : "用户" + user.getId());
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("批量查询笔记创建者失败: {}", e.getMessage());
            }
        }

        // 批量查询标签数量和标签名
        Map<Long, Long> labelCountMap = new HashMap<>();
        Map<Long, List<String>> labelNamesMap = new HashMap<>();
        if (!noteIds.isEmpty()) {
            try {
                List<Object[]> countResults = noteRepository.countLabelsByNoteIds(noteIds);
                for (Object[] row : countResults) {
                    Long noteId = row[0] instanceof Number ? ((Number) row[0]).longValue() : null;
                    Long count = row[1] instanceof Number ? ((Number) row[1]).longValue() : 0L;
                    if (noteId != null) {
                        labelCountMap.put(noteId, count);
                    }
                }
            } catch (Exception e) {
                log.warn("批量查询笔记标签数量失败: {}", e.getMessage());
            }
            try {
                List<Object[]> labelResults = noteRepository.findLabelsByNoteIds(noteIds);
                for (Object[] row : labelResults) {
                    Long noteId = row[0] instanceof Number ? ((Number) row[0]).longValue() : null;
                    String labelName = row[2] != null ? row[2].toString() : null;
                    if (noteId != null && labelName != null) {
                        labelNamesMap.computeIfAbsent(noteId, k -> new ArrayList<>()).add(labelName);
                    }
                }
            } catch (Exception e) {
                log.warn("批量查询笔记标签名失败: {}", e.getMessage());
            }
        }

        // 批量查询目录名称与路径
        Map<Long, String> folderNameMap = new HashMap<>();
        Map<Long, String> folderPathMap = new HashMap<>();
        if (!folderIds.isEmpty()) {
            try {
                List<NoteFolder> allFolders = noteFolderRepository.findAllById(folderIds);
                for (NoteFolder folder : allFolders) {
                    folderNameMap.put(folder.getId(), folder.getName());
                }
                Map<Long, List<NoteFolder>> userFolders = allFolders.stream()
                        .collect(Collectors.groupingBy(NoteFolder::getUserId));
                for (java.util.Map.Entry<Long, List<NoteFolder>> entry : userFolders.entrySet()) {
                    Map<Long, NoteFolder> folderMap = entry.getValue().stream()
                            .collect(Collectors.toMap(NoteFolder::getId, f -> f, (a, b) -> a));
                    for (NoteFolder folder : entry.getValue()) {
                        List<String> pathParts = new ArrayList<>();
                        NoteFolder current = folder;
                        while (current != null) {
                            pathParts.add(0, current.getName());
                            current = current.getParentId() != null ? folderMap.get(current.getParentId()) : null;
                        }
                        folderPathMap.put(folder.getId(), String.join(" > ", pathParts));
                    }
                }
            } catch (Exception e) {
                log.warn("批量查询目录路径失败: {}", e.getMessage());
            }
        }

        // 回填数据
        for (Map<String, Object> map : noteMaps) {
            Long noteId = map.get("id") instanceof Number ? ((Number) map.get("id")).longValue() : null;
            Long createdById = map.get("createdById") instanceof Number ? ((Number) map.get("createdById")).longValue() : null;
            map.put("createdBy", createdById != null ? creatorNameMap.getOrDefault(createdById, "用户" + createdById) : "未知");
            map.put("labelCount", noteId != null ? labelCountMap.getOrDefault(noteId, 0L) : 0L);
            map.put("labelNames", noteId != null ? labelNamesMap.getOrDefault(noteId, new ArrayList<>()) : new ArrayList<>());
            Long folderId = map.get("folderId") instanceof Number ? ((Number) map.get("folderId")).longValue() : null;
            map.put("folderName", folderId != null ? folderNameMap.getOrDefault(folderId, "") : "");
            map.put("folderPath", folderId != null ? folderPathMap.getOrDefault(folderId, "") : "");
        }
    }

	/**
	 * 管理端：获取所有笔记（包括归档和回收站），分页
	 */
	@Transactional(readOnly = true)
	public Page<Map<String, Object>> getAllNotesForAdmin(int page, int size, String keyword,
													 Long labelId, Long createdBy, Long folderId,
													 String sortBy, String sortOrder) {
		Pageable pageable = buildAdminPageable(page, size, sortBy, sortOrder);
		Page<Note> notePage;

		if (folderId != null) {
			if (keyword != null && !keyword.isBlank() && labelId != null && createdBy != null) {
				notePage = noteRepository.findByFolderIdAndLabelIdAndKeywordAndCreatedById(folderId, labelId, keyword, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank() && labelId != null) {
				notePage = noteRepository.findByFolderIdAndLabelIdAndKeyword(folderId, labelId, keyword, pageable);
			} else if (keyword != null && !keyword.isBlank() && createdBy != null) {
				notePage = noteRepository.findByFolderIdAndTitleContainingAndCreatedById(folderId, keyword, createdBy, pageable);
			} else if (labelId != null) {
				notePage = noteRepository.findByFolderIdAndLabelId(folderId, labelId, pageable);
			} else if (createdBy != null) {
				notePage = noteRepository.findByFolderIdAndCreatedById(folderId, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank()) {
				notePage = noteRepository.findByFolderIdAndTitleContaining(folderId, keyword, pageable);
			} else {
				notePage = noteRepository.findByFolderId(folderId, pageable);
			}
		} else {
			if (keyword != null && !keyword.isBlank() && labelId != null && createdBy != null) {
				notePage = noteRepository.findByLabelIdAndKeywordAndCreatedById(labelId, keyword, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank() && labelId != null) {
				notePage = noteRepository.findByLabelIdAndKeyword(labelId, keyword, pageable);
			} else if (keyword != null && !keyword.isBlank() && createdBy != null) {
				notePage = noteRepository.findByTitleContainingAndCreatedById(keyword, createdBy, pageable);
			} else if (labelId != null) {
				notePage = noteRepository.findByLabelId(labelId, pageable);
			} else if (createdBy != null) {
				notePage = noteRepository.findByCreatedById(createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank()) {
				notePage = noteRepository.findByTitleContaining(keyword, pageable);
			} else {
				notePage = noteRepository.findAll(pageable);
			}
		}

		List<Map<String, Object>> content = notePage.getContent().stream()
				.map(this::convertNoteToMap)
				.collect(Collectors.toList());
		enrichNoteMaps(content);
		return new org.springframework.data.domain.PageImpl<>(content, notePage.getPageable(), notePage.getTotalElements());
	}

	/**
	 * 管理端：获取活跃笔记（排除回收站和归档），分页
	 */
	@Transactional(readOnly = true)
	public Page<Map<String, Object>> getActiveNotesForAdmin(int page, int size, String keyword,
														 Long labelId, Long createdBy, Long folderId,
														 String sortBy, String sortOrder) {
		Pageable pageable = buildAdminPageable(page, size, sortBy, sortOrder);
		Page<Note> notePage;

		if (folderId != null) {
			if (keyword != null && !keyword.isBlank() && labelId != null && createdBy != null) {
				notePage = noteRepository.findByFolderIdAndLabelIdAndKeywordAndNotTrashedAndNotArchivedAndCreatedById(folderId, labelId, keyword, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank() && labelId != null) {
				notePage = noteRepository.findByFolderIdAndLabelIdAndKeywordAndNotTrashedAndNotArchived(folderId, labelId, keyword, pageable);
			} else if (keyword != null && !keyword.isBlank() && createdBy != null) {
				notePage = noteRepository.findByFolderIdAndIsTrashedFalseAndIsArchivedFalseAndTitleContainingAndCreatedById(folderId, keyword, createdBy, pageable);
			} else if (labelId != null) {
				notePage = noteRepository.findByFolderIdAndLabelIdAndNotTrashedAndNotArchived(folderId, labelId, pageable);
			} else if (createdBy != null) {
				notePage = noteRepository.findByFolderIdAndIsTrashedFalseAndIsArchivedFalseAndCreatedById(folderId, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank()) {
				notePage = noteRepository.findByFolderIdAndIsTrashedFalseAndIsArchivedFalseAndTitleContaining(folderId, keyword, pageable);
			} else {
				notePage = noteRepository.findByFolderIdAndIsTrashedFalseAndIsArchivedFalse(folderId, pageable);
			}
		} else {
			if (keyword != null && !keyword.isBlank() && labelId != null) {
				notePage = noteRepository.findByLabelIdAndKeywordAndNotTrashedAndNotArchived(labelId, keyword, pageable);
			} else if (keyword != null && !keyword.isBlank() && createdBy != null) {
				notePage = noteRepository.findByIsTrashedFalseAndIsArchivedFalseAndTitleContainingAndCreatedById(keyword, createdBy, pageable);
			} else if (labelId != null) {
				notePage = noteRepository.findByLabelIdAndNotTrashedAndNotArchived(labelId, pageable);
			} else if (createdBy != null) {
				notePage = noteRepository.findByIsTrashedFalseAndIsArchivedFalseAndCreatedById(createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank()) {
				notePage = noteRepository.findByIsTrashedFalseAndIsArchivedFalseAndTitleContaining(keyword, pageable);
			} else {
				notePage = noteRepository.findByIsTrashedFalseAndIsArchivedFalse(pageable);
			}
		}

		List<Map<String, Object>> content = notePage.getContent().stream()
				.map(this::convertNoteToMap)
				.collect(Collectors.toList());
		enrichNoteMaps(content);
		return new org.springframework.data.domain.PageImpl<>(content, notePage.getPageable(), notePage.getTotalElements());
	}

	/**
	 * 管理端：获取回收站笔记，分页
	 */
	@Transactional(readOnly = true)
	public Page<Map<String, Object>> getTrashedNotesForAdmin(int page, int size, String keyword,
														  Long labelId, Long createdBy, Long folderId,
														  String sortBy, String sortOrder) {
		Pageable pageable = buildAdminPageable(page, size, sortBy, sortOrder);
		Page<Note> notePage;

		if (folderId != null) {
			if (keyword != null && !keyword.isBlank() && labelId != null && createdBy != null) {
				notePage = noteRepository.findByFolderIdAndLabelIdAndKeywordAndTrashedAndCreatedById(folderId, labelId, keyword, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank() && labelId != null) {
				notePage = noteRepository.findByFolderIdAndLabelIdAndKeywordAndTrashed(folderId, labelId, keyword, pageable);
			} else if (keyword != null && !keyword.isBlank() && createdBy != null) {
				notePage = noteRepository.findByFolderIdAndIsTrashedTrueAndTitleContainingAndCreatedById(folderId, keyword, createdBy, pageable);
			} else if (labelId != null) {
				notePage = noteRepository.findByFolderIdAndLabelIdAndTrashed(folderId, labelId, pageable);
			} else if (createdBy != null) {
				notePage = noteRepository.findByFolderIdAndIsTrashedTrueAndCreatedById(folderId, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank()) {
				notePage = noteRepository.findByFolderIdAndIsTrashedTrueAndTitleContaining(folderId, keyword, pageable);
			} else {
				notePage = noteRepository.findByFolderIdAndIsTrashedTrue(folderId, pageable);
			}
		} else {
			if (keyword != null && !keyword.isBlank() && labelId != null) {
				notePage = noteRepository.findByLabelIdAndKeywordAndTrashed(labelId, keyword, pageable);
			} else if (keyword != null && !keyword.isBlank() && createdBy != null) {
				notePage = noteRepository.findByIsTrashedTrueAndTitleContainingAndCreatedById(keyword, createdBy, pageable);
			} else if (labelId != null) {
				notePage = noteRepository.findByLabelIdAndTrashed(labelId, pageable);
			} else if (createdBy != null) {
				notePage = noteRepository.findByIsTrashedTrueAndCreatedById(createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank()) {
				notePage = noteRepository.findByIsTrashedTrueAndTitleContaining(keyword, pageable);
			} else {
				notePage = noteRepository.findByIsTrashedTrue(pageable);
			}
		}

		List<Map<String, Object>> content = notePage.getContent().stream()
				.map(this::convertNoteToMap)
				.collect(Collectors.toList());
		enrichNoteMaps(content);
		return new org.springframework.data.domain.PageImpl<>(content, notePage.getPageable(), notePage.getTotalElements());
	}

	/**
	 * 管理端：获取归档笔记，分页
	 */
	@Transactional(readOnly = true)
	public Page<Map<String, Object>> getArchivedNotesForAdmin(int page, int size, String keyword,
													   Long labelId, Long createdBy, Long folderId,
													   String sortBy, String sortOrder) {
		Pageable pageable = buildAdminPageable(page, size, sortBy, sortOrder);
		Page<Note> notePage;

		// 以 specific_note.is_archived 为准，兼容 note.is_archived 未同步或旧数据场景
		if (folderId != null) {
			if (keyword != null && !keyword.isBlank() && labelId != null && createdBy != null) {
				notePage = noteRepository.findByFolderIdAndArchivedInSpecificNoteByLabelAndKeywordAndCreator(folderId, labelId, keyword, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank() && labelId != null) {
				notePage = noteRepository.findByFolderIdAndArchivedInSpecificNoteByLabelAndKeyword(folderId, labelId, keyword, pageable);
			} else if (keyword != null && !keyword.isBlank() && createdBy != null) {
				notePage = noteRepository.findByFolderIdAndArchivedInSpecificNoteByKeywordAndCreator(folderId, keyword, createdBy, pageable);
			} else if (labelId != null) {
				notePage = noteRepository.findByFolderIdAndArchivedInSpecificNoteByLabel(folderId, labelId, pageable);
			} else if (createdBy != null) {
				notePage = noteRepository.findByFolderIdAndArchivedInSpecificNoteByCreator(folderId, createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank()) {
				notePage = noteRepository.findByFolderIdAndArchivedInSpecificNoteByKeyword(folderId, keyword, pageable);
			} else {
				notePage = noteRepository.findByFolderIdAndArchivedInSpecificNote(folderId, pageable);
			}
		} else {
			if (keyword != null && !keyword.isBlank() && labelId != null) {
				notePage = noteRepository.findNotesArchivedInSpecificNoteByLabelAndKeyword(labelId, keyword, pageable);
			} else if (keyword != null && !keyword.isBlank() && createdBy != null) {
				notePage = noteRepository.findNotesArchivedInSpecificNoteByKeywordAndCreator(keyword, createdBy, pageable);
			} else if (labelId != null) {
				notePage = noteRepository.findNotesArchivedInSpecificNoteByLabel(labelId, pageable);
			} else if (createdBy != null) {
				notePage = noteRepository.findNotesArchivedInSpecificNoteByCreator(createdBy, pageable);
			} else if (keyword != null && !keyword.isBlank()) {
				notePage = noteRepository.findNotesArchivedInSpecificNoteByKeyword(keyword, pageable);
			} else {
				notePage = noteRepository.findNotesArchivedInSpecificNote(pageable);
			}
		}

		List<Map<String, Object>> content = notePage.getContent().stream()
				.map(this::convertNoteToMap)
				.collect(Collectors.toList());
		enrichNoteMaps(content);
		return new org.springframework.data.domain.PageImpl<>(content, notePage.getPageable(), notePage.getTotalElements());
	}

	/**
	 * 管理端：移入回收站（全局操作，不需要创建者权限）
	 */
	@Transactional
	public void trashNoteForAdmin(Long noteId) {
		Note note = noteRepository.findById(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		note.setTrashed(true);
		note.setTrashedAt(LocalDateTime.now());
		note.setArchived(false);
		note.setArchivedAt(null);
		noteRepository.save(note);
		// 同步更新所有 SpecificNote
		specificNoteRepository.trashByCommonNoteIds(List.of(noteId));
		log.info("管理端移入回收站: noteId={}", noteId);
	}

	/**
	 * 管理端：恢复笔记（全局操作）
	 */
	@Transactional
	public void restoreNoteForAdmin(Long noteId) {
		Note note = noteRepository.findById(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		note.setTrashed(false);
		note.setTrashedAt(null);
		noteRepository.save(note);
		specificNoteRepository.restoreByCommonNoteIds(List.of(noteId));
		log.info("管理端恢复笔记: noteId={}", noteId);
	}

	/**
	 * 管理端：归档笔记（全局操作）
	 */
	@Transactional
	public void archiveNoteForAdmin(Long noteId) {
		Note note = noteRepository.findById(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		note.setArchived(true);
		note.setArchivedAt(LocalDateTime.now());
		note.setTrashed(false);
		note.setTrashedAt(null);
		noteRepository.save(note);
		specificNoteRepository.archiveByCommonNoteIds(List.of(noteId));
		log.info("管理端归档笔记: noteId={}", noteId);
	}

	/**
	 * 管理端：取消归档（全局操作）
	 */
	@Transactional
	public void unarchiveNoteForAdmin(Long noteId) {
		Note note = noteRepository.findById(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		note.setArchived(false);
		note.setArchivedAt(null);
		noteRepository.save(note);
		specificNoteRepository.unarchiveByCommonNoteIds(List.of(noteId));
		log.info("管理端取消归档: noteId={}", noteId);
	}

	/**
	 * 管理端：永久删除笔记（清理所有关联数据）
	 */
	@Transactional
	public void deleteNoteForAdmin(Long noteId) {
		Note note = noteRepository.findById(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		try {
			// 1. 清理 note_label 关联
			specificNoteRepository.deleteLabelsFromLabelNoteBatch(List.of(noteId));
			// 2. 清理 note_collaborator
			noteRepository.deleteAllCollaboratorsByNoteId(noteId);
			// 3. 清理 note_images
			noteRepository.deleteNoteImages(noteId);
			// 4. 清理 list_items
			noteRepository.deleteListItems(noteId);
			// 5. 删除 SpecificNote
			List<SpecificNote> specifics = specificNoteRepository.findAllByCommonNoteId(noteId);
			specificNoteRepository.deleteAll(specifics);
			// 6. 删除 Note
			noteRepository.delete(note);
			log.info("管理端永久删除笔记: noteId={}", noteId);
		} catch (Exception ex) {
			log.error("管理端删除笔记失败: noteId={}", noteId, ex);
			throw new NoteNotDeletedException(ex.getMessage());
		}
	}

	/**
	 * 管理端：批量移入回收站
	 */
	@Transactional
	public void batchTrashNotesForAdmin(List<Long> noteIds) {
		if (noteIds == null || noteIds.isEmpty()) return;
		List<Note> notes = noteRepository.findAllById(noteIds);
		LocalDateTime now = LocalDateTime.now();
		for (Note note : notes) {
			note.setTrashed(true);
			note.setTrashedAt(now);
			note.setArchived(false);
			note.setArchivedAt(null);
		}
		noteRepository.saveAll(notes);
		specificNoteRepository.trashByCommonNoteIds(noteIds);
		log.info("管理端批量移入回收站: count={}", notes.size());
	}

	/**
	 * 管理端：批量恢复
	 */
	@Transactional
	public void batchRestoreNotesForAdmin(List<Long> noteIds) {
		if (noteIds == null || noteIds.isEmpty()) return;
		List<Note> notes = noteRepository.findAllById(noteIds);
		for (Note note : notes) {
			note.setTrashed(false);
			note.setTrashedAt(null);
		}
		noteRepository.saveAll(notes);
		specificNoteRepository.restoreByCommonNoteIds(noteIds);
		log.info("管理端批量恢复: count={}", notes.size());
	}

	/**
	 * 管理端：批量取消归档
	 */
	@Transactional
	public void batchUnarchiveNotesForAdmin(List<Long> noteIds) {
		if (noteIds == null || noteIds.isEmpty()) return;
		List<Note> notes = noteRepository.findAllById(noteIds);
		for (Note note : notes) {
			note.setArchived(false);
			note.setArchivedAt(null);
		}
		noteRepository.saveAll(notes);
		specificNoteRepository.unarchiveByCommonNoteIds(noteIds);
		log.info("管理端批量取消归档: count={}", notes.size());
	}

	/**
	 * 管理端：更新笔记审核状态
	 */
	@Transactional
	public void updateReviewStatusForAdmin(Long noteId, String status) {
		Note note = noteRepository.findById(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		note.setReviewStatus(status);
		noteRepository.save(note);
		log.info("管理端更新审核状态: noteId={}, status={}", noteId, status);
	}

	/**
	 * 管理端：批量更新笔记审核状态
	 */
	@Transactional
	public void batchUpdateReviewStatusForAdmin(List<Long> noteIds, String status) {
		if (noteIds == null || noteIds.isEmpty()) return;
		List<Note> notes = noteRepository.findAllById(noteIds);
		for (Note note : notes) {
			note.setReviewStatus(status);
		}
		noteRepository.saveAll(notes);
		log.info("管理端批量更新审核状态: count={}, status={}", notes.size(), status);
	}

	/**
	 * 管理端：批量永久删除
	 */
	@Transactional
	public void batchDeleteNotesForAdmin(List<Long> noteIds) {
		if (noteIds == null || noteIds.isEmpty()) return;
		try {
			// 1. 清理 note_label
			specificNoteRepository.deleteLabelsFromLabelNoteBatch(noteIds);
			// 2. 清理 note_collaborator
			for (Long noteId : noteIds) {
				noteRepository.deleteAllCollaboratorsByNoteId(noteId);
			}
			// 3. 清理 note_images
			noteRepository.deleteImagesByNoteIdBatch(noteIds);
			// 4. 清理 list_items
			noteRepository.deleteListItemsByNoteIdBatch(noteIds);
			// 5. 删除 SpecificNote
			List<SpecificNote> specifics = specificNoteRepository.findAllByCommonNoteIdIn(noteIds);
			specificNoteRepository.deleteAll(specifics);
			// 6. 删除 Note
			noteRepository.deleteAllByIdInBatch(noteIds);
			log.info("管理端批量永久删除: count={}", noteIds.size());
		} catch (Exception ex) {
			log.error("管理端批量删除失败", ex);
			throw new NoteNotDeletedException(ex.getMessage());
		}
	}

	/**
	 * 管理端：获取单个笔记详情
	 */
	@Transactional(readOnly = true)
	public Map<String, Object> getNoteByIdForAdmin(Long noteId) {
		Note note = noteRepository.findById(noteId)
				.orElseThrow(() -> new NoteNotFoundException());
		Map<String, Object> result = convertNoteToMap(note);
		enrichNoteMaps(List.of(result));

		// 补充详情字段：图片、清单项、协作者、标签
		result.put("images", note.getImages() != null ? note.getImages() : new ArrayList<>());

		// 清单项
		List<Map<String, Object>> listItems = new ArrayList<>();
		if (note.getListItems() != null) {
			for (ListItems item : note.getListItems()) {
				Map<String, Object> itemMap = new HashMap<>();
				itemMap.put("id", item.getId());
				itemMap.put("content", item.getContent());
				itemMap.put("isDone", item.isDone());
				itemMap.put("orderIndex", item.getOrderIndex());
				itemMap.put("createdAt", item.getCreatedAt());
				itemMap.put("updatedAt", item.getUpdatedAt());
				listItems.add(itemMap);
			}
		}
		result.put("listItems", listItems);

		// 协作者
		List<Map<String, Object>> collaborators = new ArrayList<>();
		if (note.getCollaboratorIds() != null && !note.getCollaboratorIds().isEmpty()) {
			try {
				R<List<com.notepartner.note.dto.UserResponseDto>> response = userFeignClient.getUsersByIds(note.getCollaboratorIds());
				if (response != null && response.getObject() != null) {
					for (com.notepartner.note.dto.UserResponseDto user : response.getObject()) {
						if (user != null && user.getId() != null) {
							Map<String, Object> collabMap = new HashMap<>();
							collabMap.put("id", user.getId());
							collabMap.put("name", user.getFullName() != null && !user.getFullName().isBlank() ? user.getFullName() : "用户" + user.getId());
							collabMap.put("email", user.getEmail());
							collaborators.add(collabMap);
						}
					}
				}
			} catch (Exception e) {
				log.warn("查询笔记协作者失败: noteId={}, error={}", noteId, e.getMessage());
			}
		}
		result.put("collaborators", collaborators);

		return result;
	}

	/**
	 * 管理端：清空回收站
	 */
	@Transactional
	public void emptyTrashForAdmin() {
		List<Note> trashedNotes = noteRepository.findByIsTrashedTrue();
		if (trashedNotes.isEmpty()) {
			log.info("管理端清空回收站: 回收站为空");
			return;
		}
		List<Long> noteIds = trashedNotes.stream().map(Note::getId).toList();
		batchDeleteNotesForAdmin(noteIds);
		log.info("管理端清空回收站: deletedCount={}", noteIds.size());
	}

}

