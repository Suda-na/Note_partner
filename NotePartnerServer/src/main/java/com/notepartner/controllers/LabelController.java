package com.notepartner.controllers;

import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
import com.notepartner.responses.SuccessResponse;
import com.notepartner.services.LabelService;
import com.notepartner.services.UserService;
import com.notepartner.utility.ResponseSuccessUtils;

import jakarta.servlet.http.HttpServletRequest;

@RequestMapping("${app.api.prefix}/label")
@RestController
@CrossOrigin(origins = "${allowed.origin}", allowedHeaders = "*", allowCredentials = "true")
public class LabelController {

	@Autowired
	private LabelService labelService;

	@Autowired
	private UserService userService;

	@PostMapping("/create")
	public ResponseEntity<SuccessResponse> createLabel(@RequestBody LabelDto labelDto, HttpServletRequest httpRequest) {
		User user = userService.getUserFromHttpRequest(httpRequest);
		LabelDto newLabelDto = labelService.createNewLabel(labelDto, user);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.LABEL_PERSIST_SUCCESS, newLabelDto));
	}

	@PutMapping("/update")
	public ResponseEntity<SuccessResponse> updateLabel(@RequestBody LabelDto labelDto, HttpServletRequest httpRequest) {
		User user = userService.getUserFromHttpRequest(httpRequest);
		LabelDto updatedLabelDto = labelService.editLabel(labelDto, user);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.LABEL_UPDATE_SUCCESS, updatedLabelDto));
	}

	@GetMapping("/all")
	public ResponseEntity<SuccessResponse> getAllLabelsByUser(HttpServletRequest httpRequest) {
		User user = userService.getUserFromHttpRequest(httpRequest);
		List<LabelDto> labelList = labelService.getLabelsByUser(user);
		return ResponseEntity.ok().body(
				new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.LABEL_FETCHING_SUCCESS, labelList));
	}

	@DeleteMapping("/delete")
	public ResponseEntity<SuccessResponse> deleteLabelByUser(@RequestParam("id") Long labelId,
			HttpServletRequest httpRequest) {
		User user = userService.getUserFromHttpRequest(httpRequest);
		boolean isDeleted = labelService.deleteLabel(labelId, user);
		return ResponseEntity.ok()
				.body(new SuccessResponse(HttpStatus.OK.value(), ResponseSuccessUtils.LABEL_DELETE_SUCCESS, isDeleted));
	}

}
