package com.notepartner.label.service;

import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import com.notepartner.label.dto.LabelDto;
import com.notepartner.label.entity.User;
import com.notepartner.label.exceptions.LabelAlreadyExistException;
import com.notepartner.label.exceptions.LabelNotFoundException;
import com.notepartner.label.exceptions.LabelNotPersistedException;
import com.notepartner.label.exceptions.LabelNotUpdatedException;
import com.notepartner.label.repository.LabelRepository;
import com.notepartner.label.entity.Label;
import com.notepartner.label.feign.NoteFeignClient;
import com.notepartner.label.utility.LabelUtils;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class LabelService {

	@Autowired
	private LabelRepository labelRepository;

	@Autowired
	private NoteFeignClient noteFeignClient;

	@org.springframework.transaction.annotation.Transactional
	@CacheEvict(value = "labels", key = "#currentUser.id")
	public LabelDto createNewLabel(LabelDto labelDto, User currentUser) {
		// 清理XSS：对标签名称进行HTML转义
		String safeName = escapeHtml(labelDto.getLabelName());
		if (labelRepository.existsByLabelNameAndUserId(safeName, currentUser.getId())) {
			log.error(LabelUtils.LABEL_ALREADY_EXIST_ERROR, safeName);
			throw new LabelAlreadyExistException();
		}
		try {
			Label label = Label.builder()
					.labelName(safeName)
					.isImportant(labelDto.isImportant())
					.userId(currentUser.getId())
					.build();
			Label savedLabel = labelRepository.save(label);
			log.info(LabelUtils.LABEL_PERSIST_SUCCESS, savedLabel);
			return getLabelDtoFromLabel(savedLabel);
		} catch (Exception ex) {
			log.error(LabelUtils.LABEL_PERSIST_ERROR, ex.getMessage());
			throw new LabelNotPersistedException(ex.getMessage());
		}
	}

	@org.springframework.transaction.annotation.Transactional
	@CacheEvict(value = "labels", key = "#currentUser.id")
	public boolean deleteLabel(Long labelId, User currentUser) {
		try {
			// 通过 Feign 调用 note-service 清理 note_label 关联
			try {
				noteFeignClient.deleteLabelAssociations(labelId);
			} catch (Exception ex) {
				log.warn("清理标签关联时出错（note-service可能未启动）: {}", ex.getMessage());
			}
			labelRepository.deleteByIdAndUserId(labelId, currentUser.getId());
			log.info(LabelUtils.LABEL_DELETE_SUCCESS, labelId);
			return true;
		} catch (Exception ex) {
			log.error(LabelUtils.LABEL_DELETE_ERROR, labelId, ex.getMessage());
			throw new LabelNotFoundException(ex.getMessage());
		}
	}

	@org.springframework.transaction.annotation.Transactional
	@CacheEvict(value = "labels", key = "#currentUser.id")
	public LabelDto editLabel(LabelDto labelDto, User currentUser) {
		// 清理XSS：对标签名称进行HTML转义
		String safeName = escapeHtml(labelDto.getLabelName());
		try {
			Label label = labelRepository.findByIdAndUserId(labelDto.getId(), currentUser.getId())
					.orElseThrow(() -> new LabelNotFoundException("Label not found with id: " + labelDto.getId()));
			// 检查重名（排除自身）
			if (!label.getLabelName().equals(safeName)
					&& labelRepository.existsByLabelNameAndUserId(safeName, currentUser.getId())) {
				log.error(LabelUtils.LABEL_ALREADY_EXIST_ERROR, safeName);
				throw new LabelAlreadyExistException();
			}
			label.setLabelName(safeName);
			label.setImportant(labelDto.isImportant());
			Label savedLabel = labelRepository.save(label);
			log.info(LabelUtils.LABEL_UPDATE_SUCCESS, savedLabel.getId());
			return getLabelDtoFromLabel(savedLabel);
		} catch (LabelAlreadyExistException ex) {
			throw ex;
		} catch (Exception ex) {
			log.error(LabelUtils.LABEL_UPDATE_ERROR, labelDto.getId(), ex.getMessage());
			throw new LabelNotUpdatedException(ex.getMessage());
		}
	}

	// 步骤 3：标签列表缓存（按用户 ID 区分，TTL 10 分钟）
	@Cacheable(value = "labels", key = "#currentUser.id", unless = "#result == null || #result.isEmpty()")
	@org.springframework.transaction.annotation.Transactional(readOnly = true)
	public List<LabelDto> getLabelsByUser(User currentUser) {
		try {
			List<Label> labelList = labelRepository.findAllByUserIdOrderByLabelName(currentUser.getId());
			List<LabelDto> labelDtoList = labelList.stream()
					.map(this::getLabelDtoFromLabel)
					.toList();
			log.info(LabelUtils.LABEL_FETCH_SUCCESS, currentUser.getId());
			return labelDtoList;
		} catch (Exception ex) {
			log.error(LabelUtils.LABEL_FETCH_ERROR, currentUser.getId(), ex.getMessage());
			throw new LabelNotFoundException(ex.getMessage());
		}
	}

	private LabelDto getLabelDtoFromLabel(Label savedLabel) {
		LabelDto labelDto = new LabelDto();
		labelDto.setId(savedLabel.getId());
		labelDto.setLabelName(savedLabel.getLabelName());
		labelDto.setImportant(savedLabel.isImportant());
		labelDto.setCreatedAt(savedLabel.getCreatedAt());
		if (savedLabel.getCreatedAt() != null && savedLabel.getUpdatedAt() != null
				&& !savedLabel.getCreatedAt().equals(savedLabel.getUpdatedAt())) {
			labelDto.setUpdatedAt(savedLabel.getUpdatedAt());
		}
		return labelDto;
	}

	/**
	 * HTML转义，防止XSS攻击
	 */
	private String escapeHtml(String input) {
		if (input == null) {
			return null;
		}
		return input
			.replace("&", "&amp;")
			.replace("<", "&lt;")
			.replace(">", "&gt;")
			.replace("\"", "&quot;")
			.replace("'", "&#x27;");
	}

}