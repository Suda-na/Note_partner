package com.notepartner.controllers;

import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.notepartner.dto.ColorUpdateDto;
import com.notepartner.dto.LabelDto;
import com.notepartner.dto.NoteDto;
import com.notepartner.entities.User;
import com.notepartner.common.result.R;
import com.notepartner.services.NoteService;
import com.notepartner.utility.ResponseSuccessUtils;

import jakarta.validation.Valid;

@RequestMapping("${app.api.prefix}/note")
@RestController
public class NoteController {

	private final NoteService noteService;

	public NoteController(NoteService noteService) {
		this.noteService = noteService;
	}

	// 步骤 4：所有端点统一使用 @AuthenticationPrincipal 替代 getUserFromHttpRequest

	@PostMapping("/create")
	public ResponseEntity<R<NoteDto>> createNote(@Valid @RequestBody NoteDto notedto,
			@AuthenticationPrincipal User user) {
		NoteDto note = noteService.createNewNote(notedto, user);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_PERSIST_SUCCESS));
	}

	@PostMapping("/add/label")
	public ResponseEntity<R<NoteDto>> addLabelToNote(@RequestParam("labelId") Long labelId,
			@RequestParam("noteId") Long noteId, @AuthenticationPrincipal User user) {
		NoteDto note = noteService.addLabelToNote(user, noteId, labelId);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_UPDATE_SUCCESS));
	}

	@DeleteMapping("/delete/label")
	public ResponseEntity<R<NoteDto>> removeLabelFromNote(@RequestParam("noteId") Long noteId,
			@RequestParam("labelId") Long labelId, @AuthenticationPrincipal User user) {
		NoteDto note = noteService.deleteLabelFromNote(user, noteId, labelId);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.LABEL_DELETE_SUCCESS));
	}

	@PostMapping("/add/new/label")
	public ResponseEntity<R<NoteDto>> addNewLabelAndAddToNote(@Valid @RequestBody LabelDto labelDto,
			@RequestParam("id") Long noteId, @AuthenticationPrincipal User user) {
		NoteDto note = noteService.addNewLabelToNote(user, noteId, labelDto);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_UPDATE_SUCCESS));
	}

	@GetMapping("/all")
	public ResponseEntity<R<Page<NoteDto>>> getAllNotes(@AuthenticationPrincipal User user,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		// 步骤 6：列表接口引入分页，避免全量加载
		Page<NoteDto> notesPage = noteService.getAllNotesForUser(user, page, size);
		return ResponseEntity.ok().body(R.ok(notesPage, ResponseSuccessUtils.NOTE_FETCHING_SUCCESS));
	}

	@GetMapping("/label")
	public ResponseEntity<R<Page<NoteDto>>> getNotesByLabel(@RequestParam("labelId") Long labelId,
			@AuthenticationPrincipal User user,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		// 步骤 6：按标签查询引入分页
		Page<NoteDto> notesPage = noteService.getNotesByUserAndLabelId(user, labelId, page, size);
		return ResponseEntity.ok().body(R.ok(notesPage, ResponseSuccessUtils.NOTE_FETCHING_SUCCESS));
	}

	@GetMapping("/label/all")
	public ResponseEntity<R<Map<Long, List<Long>>>> getAllNotesByLabelIds(@AuthenticationPrincipal User user) {
		Map<Long, List<Long>> notesMap = noteService.getAllNotesByUserAndLabelIds(user);
		return ResponseEntity.ok().body(R.ok(notesMap, ResponseSuccessUtils.NOTE_FETCHING_SUCCESS));
	}

	@GetMapping("/labelled")
	public ResponseEntity<R<List<NoteDto>>> getAllNotesWithLabels(@AuthenticationPrincipal User user) {
		List<NoteDto> notesList = noteService.getAllNotesWithLabelsByUser(user);
		return ResponseEntity.ok().body(R.ok(notesList, ResponseSuccessUtils.NOTE_FETCHING_SUCCESS));
	}

	@GetMapping("/get")
	public ResponseEntity<R<NoteDto>> getNote(@AuthenticationPrincipal User user,
			@RequestParam("noteId") Long noteId) {
		NoteDto note = noteService.getNoteById(user, noteId);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_FETCHING_SUCCESS));
	}

	@GetMapping("/get/trash")
	public ResponseEntity<R<Page<NoteDto>>> getAllTrashedNotes(@AuthenticationPrincipal User user,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		// 步骤 6：回收站列表引入分页
		Page<NoteDto> notesPage = noteService.getAllTrashedNotes(user, page, size);
		return ResponseEntity.ok().body(R.ok(notesPage, ResponseSuccessUtils.NOTE_FETCHING_SUCCESS));
	}

	@GetMapping("/get/archive")
	public ResponseEntity<R<Page<NoteDto>>> getAllArchivedNotes(@AuthenticationPrincipal User user,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		// 步骤 6：归档列表引入分页
		Page<NoteDto> notesPage = noteService.getAllArchivedNotes(user, page, size);
		return ResponseEntity.ok().body(R.ok(notesPage, ResponseSuccessUtils.NOTE_FETCHING_SUCCESS));
	}

	@GetMapping("/get/reminder")
	public ResponseEntity<R<Page<NoteDto>>> getAllReminderNotes(@AuthenticationPrincipal User user,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		// 步骤 6：提醒列表引入分页
		Page<NoteDto> notesPage = noteService.getAllNotesByReminder(user, page, size);
		return ResponseEntity.ok().body(R.ok(notesPage, ResponseSuccessUtils.NOTE_FETCHING_SUCCESS));
	}

	@PutMapping("/update")
	public ResponseEntity<R<NoteDto>> updateNote(@Valid @RequestBody NoteDto notedto,
			@AuthenticationPrincipal User user) {
		NoteDto note = noteService.updateExistingNote(notedto, user);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_UPDATE_SUCCESS));
	}

	@PutMapping("/update/pin")
	public ResponseEntity<R<NoteDto>> pinNote(@RequestParam("noteId") Long noteId,
			@AuthenticationPrincipal User user) {
		NoteDto note = noteService.pinNote(user, noteId);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_UPDATE_SUCCESS));
	}

	@PutMapping("/update/color")
	public ResponseEntity<R<NoteDto>> updateColor(@RequestBody ColorUpdateDto colorDto,
			@AuthenticationPrincipal User user) {
		NoteDto note = noteService.updateColorOfNote(user, colorDto);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_UPDATE_SUCCESS));
	}

	@PutMapping("/update/archive")
	public ResponseEntity<R<NoteDto>> archiveNote(@RequestParam("noteId") Long noteId,
			@AuthenticationPrincipal User user) {
		NoteDto note = noteService.archiveNote(user, noteId);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_UPDATE_SUCCESS));
	}

	@PutMapping("/update/trash")
	public ResponseEntity<R<NoteDto>> trashNote(@RequestParam("noteId") Long noteId,
			@AuthenticationPrincipal User user) {
		NoteDto note = noteService.trashNote(user, noteId);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_UPDATE_SUCCESS));
	}

	@PostMapping("/add/collaborator")
	public ResponseEntity<R<NoteDto>> addCollaboratorToNote(
			@RequestParam("collaboratorEmail") String collaboratorEmail, @RequestParam("noteId") Long noteId,
			@AuthenticationPrincipal User user) {
		NoteDto note = noteService.addCollaboratorToNote(user, noteId, collaboratorEmail);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.NOTE_UPDATE_SUCCESS));
	}

	@DeleteMapping("/delete/collaborator")
	public ResponseEntity<R<NoteDto>> removeCollaboratorFromNote(@RequestParam("noteId") Long noteId,
			@RequestParam("collaboratorEmail") String collaboratorEmail, @AuthenticationPrincipal User user) {
		NoteDto note = noteService.deleteCollaboratorFromNote(user, noteId, collaboratorEmail);
		return ResponseEntity.ok().body(R.ok(note, ResponseSuccessUtils.COLLABORATOR_DELETE_SUCCESS));
	}

	@DeleteMapping("/delete")
	public ResponseEntity<R<Boolean>> deleteNoteByUser(@RequestParam("noteId") Long noteId,
			@AuthenticationPrincipal User user) {
		boolean isDeleted = noteService.deleteNoteByUserAndId(user, noteId);
		return ResponseEntity.ok().body(R.ok(isDeleted, ResponseSuccessUtils.NOTE_DELETE_SUCCESS));
	}

}
