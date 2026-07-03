package com.notepartner.label.controller;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.notepartner.common.result.R;
import com.notepartner.label.dto.LabelDto;
import com.notepartner.label.entity.User;
import com.notepartner.label.service.LabelService;
import com.notepartner.label.feign.UserFeignClient;
import com.notepartner.label.dto.UserResponseDto;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import com.alibaba.csp.sentinel.slots.block.BlockException;
import com.alibaba.csp.sentinel.annotation.SentinelResource;

@RequestMapping("${app.api.prefix}/label")
@RestController
@RequiredArgsConstructor
@Slf4j
public class LabelController {

	private final LabelService labelService;
	private final UserFeignClient userFeignClient;

	@PostMapping("/create")
	@SentinelResource(value = "createLabel", blockHandler = "createLabelBlockHandler")
	public ResponseEntity<R<LabelDto>> createLabel(@Valid @RequestBody LabelDto labelDto,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		LabelDto newLabelDto = labelService.createNewLabel(labelDto, user);
		return ResponseEntity.ok(R.ok(newLabelDto));
	}

	@PutMapping("/update")
	@SentinelResource(value = "updateLabel", blockHandler = "updateLabelBlockHandler")
	public ResponseEntity<R<LabelDto>> updateLabel(@Valid @RequestBody LabelDto labelDto,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		LabelDto updatedLabelDto = labelService.editLabel(labelDto, user);
		return ResponseEntity.ok(R.ok(updatedLabelDto));
	}

	@GetMapping("/all")
	@SentinelResource(value = "getAllLabelsByUser", blockHandler = "getAllLabelsByUserBlockHandler")
	public ResponseEntity<R<List<LabelDto>>> getAllLabelsByUser(@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		List<LabelDto> labelList = labelService.getLabelsByUser(user);
		return ResponseEntity.ok(R.ok(labelList));
	}

	@DeleteMapping("/delete")
	@SentinelResource(value = "deleteLabelByUser", blockHandler = "deleteLabelByUserBlockHandler")
	public ResponseEntity<R<Boolean>> deleteLabelByUser(@RequestParam("id") Long labelId,
			@RequestHeader("X-User-Id") Long userId) {
		User user = getUserFromHeader(userId);
		boolean isDeleted = labelService.deleteLabel(labelId, user);
		return ResponseEntity.ok(R.ok(isDeleted));
	}

	// Block handlers for Sentinel
	public ResponseEntity<R<LabelDto>> createLabelBlockHandler(LabelDto labelDto, Long userId, BlockException ex) {
		log.warn("createLabel 被限流, userId: {}", userId);
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(R.fail(429, "系统繁忙，请稍后重试"));
	}

	public ResponseEntity<R<LabelDto>> updateLabelBlockHandler(LabelDto labelDto, Long userId, BlockException ex) {
		log.warn("updateLabel 被限流, userId: {}", userId);
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(R.fail(429, "系统繁忙，请稍后重试"));
	}

	public ResponseEntity<R<List<LabelDto>>> getAllLabelsByUserBlockHandler(Long userId, BlockException ex) {
		log.warn("getAllLabelsByUser 被限流, userId: {}", userId);
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(R.fail(429, "系统繁忙，请稍后重试"));
	}

	public ResponseEntity<R<Boolean>> deleteLabelByUserBlockHandler(Long labelId, Long userId, BlockException ex) {
		log.warn("deleteLabelByUser 被限流, userId: {}", userId);
		return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
				.body(R.fail(429, "系统繁忙，请稍后重试"));
	}

	private User getUserFromHeader(Long userId) {
		R<UserResponseDto> response = userFeignClient.getUserById(userId);
		if (response == null || !response.isSuccess() || response.getObject() == null) {
			throw new RuntimeException("用户不存在");
		}
		UserResponseDto userDto = response.getObject();
		User user = new User();
		user.setId(userDto.getId());
		user.setEmail(userDto.getEmail());
		user.setFullName(userDto.getFullName());
		return user;
	}
}