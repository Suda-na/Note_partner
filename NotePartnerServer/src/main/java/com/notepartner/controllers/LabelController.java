package com.notepartner.controllers;

import java.util.List;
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

import com.notepartner.dto.LabelDto;
import com.notepartner.entities.User;
import com.notepartner.common.result.R;
import com.notepartner.services.LabelService;
import com.notepartner.utility.ResponseSuccessUtils;

import jakarta.validation.Valid;

@RequestMapping("${app.api.prefix}/label")
@RestController
public class LabelController {

	private final LabelService labelService;

	public LabelController(LabelService labelService) {
		this.labelService = labelService;
	}

	// 步骤 4：所有端点统一使用 @AuthenticationPrincipal 替代 getUserFromHttpRequest

	@PostMapping("/create")
	public ResponseEntity<R<LabelDto>> createLabel(@Valid @RequestBody LabelDto labelDto,
			@AuthenticationPrincipal User user) {
		LabelDto newLabelDto = labelService.createNewLabel(labelDto, user);
		return ResponseEntity.ok().body(R.ok(newLabelDto, ResponseSuccessUtils.LABEL_PERSIST_SUCCESS));
	}

	@PutMapping("/update")
	public ResponseEntity<R<LabelDto>> updateLabel(@Valid @RequestBody LabelDto labelDto,
			@AuthenticationPrincipal User user) {
		LabelDto updatedLabelDto = labelService.editLabel(labelDto, user);
		return ResponseEntity.ok().body(R.ok(updatedLabelDto, ResponseSuccessUtils.LABEL_UPDATE_SUCCESS));
	}

	@GetMapping("/all")
	public ResponseEntity<R<List<LabelDto>>> getAllLabelsByUser(@AuthenticationPrincipal User user) {
		List<LabelDto> labelList = labelService.getLabelsByUser(user);
		return ResponseEntity.ok().body(R.ok(labelList, ResponseSuccessUtils.LABEL_FETCHING_SUCCESS));
	}

	@DeleteMapping("/delete")
	public ResponseEntity<R<Boolean>> deleteLabelByUser(@RequestParam("id") Long labelId,
			@AuthenticationPrincipal User user) {
		boolean isDeleted = labelService.deleteLabel(labelId, user);
		return ResponseEntity.ok().body(R.ok(isDeleted, ResponseSuccessUtils.LABEL_DELETE_SUCCESS));
	}

}
