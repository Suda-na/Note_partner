package com.notepartner.note.controller;

import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.notepartner.note.dto.ColorUpdateDto;
import com.notepartner.note.dto.LabelDto;
import com.notepartner.note.dto.NoteDto;
import com.notepartner.note.dto.NoteFolderDto;
import com.notepartner.note.dto.SuccessResponse;
import com.notepartner.note.service.NoteFolderService;
import com.notepartner.note.service.NoteService;
import com.notepartner.note.utility.ResponseSuccessUtils;
import com.notepartner.note.repository.UserRepository;
import com.notepartner.note.entity.User;
import com.notepartner.note.exceptions.users.UserNotFoundException;
import com.alibaba.csp.sentinel.annotation.SentinelResource;
import com.alibaba.csp.sentinel.slots.block.BlockException;
import lombok.extern.slf4j.Slf4j;

import jakarta.validation.Valid;

@Slf4j
@RequestMapping("${app.api.prefix}/note")
@RestController
public class NoteController {

	private final NoteService noteService;
	private final NoteFolderService noteFolderService;
	private final UserRepository userRepository;

	public NoteController(NoteService noteService, NoteFolderService noteFolderService, UserRepository userRepository) {
		this.noteService = noteService;
		this.noteFolderService = noteFolderService;
		this.userRepository = userRepository;
	}

	// 步骤 4：所有端点统一使用 @RequestHeader("X-User-Id") 替代 @AuthenticationPrincipal
	// 微服务架构：通过网关注入用户ID，不再使用Spring Security的@AuthenticationPrincipal

	/**
	 * 根据用户ID获取User对象
	 * 微服务架构中，网关已验证JWT并注入X-User-Id头
	 * @param userId 用户ID（从请求头获取）
	 * @return User对象
	 */
	private User getUserFromHeader(Long userId) {
		return userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException("用户不存在，ID: " + userId));
	}

	@PostMapping("/create")
	@SentinelResource(value = "createNote", blockHandler = "createNoteBlockHandler")
	public ResponseEntity<SuccessResponse> createNote(@Valid @RequestBody NoteDto notedto,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.createNewNote(notedto, user);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_PERSIST_SUCCESS, note));
	}

	/**
	 * 限流/熔断后处理（BlockException）
	 */
	public ResponseEntity<SuccessResponse> createNoteBlockHandler(NoteDto notedto, Long userId, BlockException ex) {
		log.warn("createNote 被限流, userId: {}", userId);
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(new SuccessResponse(429, "系统繁忙，请稍后重试", null));
	}

	@PostMapping("/add/label")
	public ResponseEntity<SuccessResponse> addLabelToNote(@RequestParam("labelId") Long labelId,
			@RequestParam("noteId") Long noteId, @RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.addLabelToNote(user, noteId, labelId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	@DeleteMapping("/delete/label")
	public ResponseEntity<SuccessResponse> removeLabelFromNote(@RequestParam("noteId") Long noteId,
			@RequestParam("labelId") Long labelId, @RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.deleteLabelFromNote(user, noteId, labelId);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.COLLABORATOR_DELETE_SUCCESS, note));
	}

	@PostMapping("/add/new/label")
	public ResponseEntity<SuccessResponse> addNewLabelAndAddToNote(@Valid @RequestBody LabelDto labelDto,
			@RequestParam("id") Long noteId, @RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.addNewLabelToNote(user, noteId, labelDto);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	@GetMapping("/all")
	@SentinelResource(value = "noteList", blockHandler = "getAllNotesBlockHandler")
	public ResponseEntity<SuccessResponse> getAllNotes(@RequestHeader("X-User-Id") Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		User user = getUserFromHeader(userId);
		// 步骤 6：列表接口引入分页，避免全量加载
		Page<NoteDto> notesPage = noteService.getAllNotesForUser(user, page, size);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, notesPage));
	}

	/**
	 * 限流/熔断后处理（BlockException）
	 */
	public ResponseEntity<SuccessResponse> getAllNotesBlockHandler(Long userId, int page, int size, BlockException ex) {
		log.warn("getAllNotes 被限流, userId: {}", userId);
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(new SuccessResponse(429, "系统繁忙，请稍后重试", null));
	}

	@GetMapping("/label")
	public ResponseEntity<SuccessResponse> getNotesByLabel(@RequestParam("labelId") Long labelId,
			@RequestHeader("X-User-Id") Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		User user = getUserFromHeader(userId);
		// 步骤 6：按标签查询引入分页
		Page<NoteDto> notesPage = noteService.getNotesByUserAndLabelId(user, labelId, page, size);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, notesPage));
	}

	@GetMapping("/label/all")
	public ResponseEntity<SuccessResponse> getAllNotesByLabelIds(@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		Map<Long, List<Long>> notesMap = noteService.getAllNotesByUserAndLabelIds(user);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, notesMap));
	}

	@GetMapping("/labelled")
	public ResponseEntity<SuccessResponse> getAllNotesWithLabels(@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		List<NoteDto> notesList = noteService.getAllNotesWithLabelsByUser(user);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, notesList));
	}

	@GetMapping("/get")
	public ResponseEntity<SuccessResponse> getNote(@RequestHeader("X-User-Id") Long userId,
			@RequestParam("noteId") Long noteId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.getNoteById(user, noteId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, note));
	}

	@GetMapping("/get/trash")
	public ResponseEntity<SuccessResponse> getAllTrashedNotes(@RequestHeader("X-User-Id") Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		User user = getUserFromHeader(userId);
		// 步骤 6：回收站列表引入分页
		Page<NoteDto> notesPage = noteService.getAllTrashedNotes(user, page, size);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, notesPage));
	}

	@GetMapping("/get/archive")
	public ResponseEntity<SuccessResponse> getAllArchivedNotes(@RequestHeader("X-User-Id") Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		User user = getUserFromHeader(userId);
		// 步骤 6：归档列表引入分页
		Page<NoteDto> notesPage = noteService.getAllArchivedNotes(user, page, size);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, notesPage));
	}

	@GetMapping("/get/reminder")
	public ResponseEntity<SuccessResponse> getAllReminderNotes(@RequestHeader("X-User-Id") Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		User user = getUserFromHeader(userId);
		// 步骤 6：提醒列表引入分页
		Page<NoteDto> notesPage = noteService.getAllNotesByReminder(user, page, size);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, notesPage));
	}

	@PutMapping("/update")
	@SentinelResource(value = "updateNote", blockHandler = "updateNoteBlockHandler")
	public ResponseEntity<SuccessResponse> updateNote(@Valid @RequestBody NoteDto notedto,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.updateExistingNote(notedto, user);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	/**
	 * 限流/熔断后处理（BlockException）
	 */
	public ResponseEntity<SuccessResponse> updateNoteBlockHandler(NoteDto notedto, Long userId, BlockException ex) {
		log.warn("updateNote 被限流, userId: {}", userId);
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(new SuccessResponse(429, "系统繁忙，请稍后重试", null));
	}

	/**
	 * 按 commonNoteId 更新笔记内容（仅供协作服务内部调用，仅更新 content 字段）
	 */
	@PutMapping("/collab/{commonNoteId}/content")
	public ResponseEntity<SuccessResponse> updateCollaborationNoteContent(
			@PathVariable("commonNoteId") Long commonNoteId,
			@RequestBody Map<String, String> body,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		String content = body.getOrDefault("content", "");
		noteService.updateCommonNoteContent(user, commonNoteId, content);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "内容同步成功", true));
	}

	@PutMapping("/update/pin")
	public ResponseEntity<SuccessResponse> pinNote(@RequestParam("noteId") Long noteId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.pinNote(user, noteId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	@PutMapping("/update/color")
	public ResponseEntity<SuccessResponse> updateColor(@RequestBody ColorUpdateDto colorDto,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.updateColorOfNote(user, colorDto);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	@PutMapping("/update/archive")
	public ResponseEntity<SuccessResponse> archiveNote(@RequestParam("noteId") Long noteId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.archiveNote(user, noteId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	@PutMapping("/update/trash")
	public ResponseEntity<SuccessResponse> trashNote(@RequestParam("noteId") Long noteId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.trashNote(user, noteId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	@PostMapping("/add/collaborator")
	public ResponseEntity<SuccessResponse> addCollaboratorToNote(
			@RequestParam("collaboratorEmail") String collaboratorEmail, @RequestParam("noteId") Long noteId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.addCollaboratorToNote(user, noteId, collaboratorEmail);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	@DeleteMapping("/delete/collaborator")
	public ResponseEntity<SuccessResponse> removeCollaboratorFromNote(@RequestParam("noteId") Long noteId,
			@RequestParam("collaboratorEmail") String collaboratorEmail, @RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.deleteCollaboratorFromNote(user, noteId, collaboratorEmail);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.COLLABORATOR_DELETE_SUCCESS, note));
	}

	@DeleteMapping("/delete")
	@SentinelResource(value = "deleteNote", blockHandler = "deleteNoteBlockHandler")
	public ResponseEntity<SuccessResponse> deleteNoteByUser(@RequestParam("noteId") Long noteId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		boolean isDeleted = noteService.deleteNoteByUserAndId(user, noteId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_DELETE_SUCCESS, isDeleted));
	}

	/**
	 * 限流/熔断后处理（BlockException）
	 */
	public ResponseEntity<SuccessResponse> deleteNoteBlockHandler(Long noteId, Long userId, BlockException ex) {
		log.warn("deleteNote 被限流, userId: {}, noteId: {}", userId, noteId);
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(new SuccessResponse(429, "系统繁忙，请稍后重试", null));
	}

	/**
	 * 批量删除标签关联（供 label-service 通过 Feign 调用）
	 * 当标签被删除时，清理所有使用该标签的笔记关联
	 */
	@DeleteMapping("/label/{labelId}/associations")
	public ResponseEntity<SuccessResponse> deleteLabelAssociations(@PathVariable("labelId") Long labelId) {
		noteService.deleteLabelAssociations(labelId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "标签关联删除成功", true));
	}

	// ==================== 目录管理 ====================

	@GetMapping("/folders")
	public ResponseEntity<SuccessResponse> getFolderTree(@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		List<NoteFolderDto> tree = noteFolderService.getFolderTree(user.getId());
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, tree));
	}

	@PostMapping("/folder")
	public ResponseEntity<SuccessResponse> createFolder(@Valid @RequestBody NoteFolderDto dto,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteFolderDto folder = noteFolderService.createFolder(dto, user);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "目录创建成功", folder));
	}

	@PutMapping("/folder/{folderId}")
	public ResponseEntity<SuccessResponse> updateFolder(@PathVariable("folderId") Long folderId,
			@Valid @RequestBody NoteFolderDto dto,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteFolderDto folder = noteFolderService.updateFolder(folderId, dto, user);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "目录更新成功", folder));
	}

	@DeleteMapping("/folder/{folderId}")
	public ResponseEntity<SuccessResponse> deleteFolder(@PathVariable("folderId") Long folderId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		noteFolderService.deleteFolder(folderId, user);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "目录删除成功", true));
	}

	@PutMapping("/folder/{folderId}/move")
	public ResponseEntity<SuccessResponse> moveFolder(@PathVariable("folderId") Long folderId,
			@RequestParam(required = false) Long parentId,
			@RequestParam(required = false) Integer sortOrder,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteFolderDto folder = noteFolderService.moveFolder(folderId, parentId, sortOrder, user);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "目录移动成功", folder));
	}

	@GetMapping("/folder/{folderId}")
	public ResponseEntity<SuccessResponse> getNotesByFolder(@PathVariable("folderId") Long folderId,
			@RequestHeader("X-User-Id") Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		User user = getUserFromHeader(userId);
		Page<NoteDto> notesPage = noteService.getNotesByFolderId(user, folderId, page, size);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, notesPage));
	}

	@GetMapping("/folder/{folderId}/path")
	public ResponseEntity<SuccessResponse> getFolderPath(@PathVariable("folderId") Long folderId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		List<NoteFolderDto> path = noteFolderService.getFolderPath(folderId, user.getId());
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_FETCHING_SUCCESS, path));
	}

	@PutMapping("/{noteId}/folder")
	public ResponseEntity<SuccessResponse> moveNoteToFolder(@PathVariable("noteId") Long noteId,
			@RequestParam(required = false) Long folderId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		NoteDto note = noteService.moveNoteToFolder(user, noteId, folderId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.NOTE_UPDATE_SUCCESS, note));
	}

	/**
	 * 校验用户是否有权限编辑指定笔记
	 * 供协作服务内部调用
	 */
	@GetMapping("/collab/{noteId}/can-edit")
	public ResponseEntity<SuccessResponse> canEditNote(@PathVariable("noteId") Long noteId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		boolean canEdit = noteService.canEditNote(user, noteId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "权限校验成功", canEdit));
	}

	/**
	 * 按 commonNoteId 获取笔记内容
	 * 供协作服务内部调用，用于服务端 Yjs 文档初始化（避免客户端重复 seed 导致内容翻倍）
	 */
	@GetMapping("/collab/{commonNoteId}/content")
	public ResponseEntity<SuccessResponse> getCollaborationNoteContent(
			@PathVariable("commonNoteId") Long commonNoteId) {
		String content = noteService.getCommonNoteContent(commonNoteId);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), "获取内容成功", content));
	}

}

