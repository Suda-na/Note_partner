package com.notepartner.note.service;

import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import com.notepartner.note.dto.LabelDto;
import com.notepartner.note.entity.Label;
import com.notepartner.note.entity.User;
import com.notepartner.note.exceptions.labels.LabelAlreadyExistException;
import com.notepartner.note.exceptions.labels.LabelNotDeletedException;
import com.notepartner.note.exceptions.labels.LabelNotFoundException;
import com.notepartner.note.exceptions.labels.LabelNotPersistedException;
import com.notepartner.note.exceptions.labels.LabelNotUpdatedException;
import com.notepartner.note.exceptions.labels.LabelsNotFoundException;
import com.notepartner.note.repository.LabelRepository;
import com.notepartner.note.repository.SpecificNoteRepository;
import com.notepartner.note.utility.LabelUtils;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class LabelService {

	@Autowired
	private LabelRepository labelRepository;

	@Autowired
	private SpecificNoteRepository specificNoteRepository;

	// 注意：使用 Spring 的 @Transactional（org.springframework.transaction.annotation.Transactional）
	// 而非 jakarta.transaction.Transactional（JTA），确保与 @Cacheable 正确配合。
	@org.springframework.transaction.annotation.Transactional
	@CacheEvict(value = "labels", key = "#currentUser.id")
	public LabelDto createNewLabel(LabelDto labelDto, User currentUser) {
		// 清理XSS：对标签名称进行HTML转义
		String safeName = escapeHtml(labelDto.getLabelName());
		if (labelRepository.existsByLabelNameAndUser(safeName, currentUser)) {
			log.error(LabelUtils.LABEL_ALREADY_EXIST_ERROR, safeName);
			throw new LabelAlreadyExistException();
		}
		try {
			Label label = Label.builder()
					.labelName(safeName)
					.isImportant(labelDto.isImportant())
					.user(currentUser)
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
			specificNoteRepository.deleteLabelsFromLabelNote(labelId);
			labelRepository.deleteByIdAndUser(labelId, currentUser.getId());
			log.info(LabelUtils.LABEL_DELETE_SUCCESS, labelId);
			return true;
		} catch (Exception ex) {
			log.error(LabelUtils.LABEL_DELETE_ERROR, labelId, ex.getMessage());
			throw new LabelNotDeletedException(ex.getMessage());
		}
	}

	@org.springframework.transaction.annotation.Transactional
	@CacheEvict(value = "labels", key = "#currentUser.id")
	public LabelDto editLabel(LabelDto labelDto, User currentUser) {
		// 清理XSS：对标签名称进行HTML转义
		String safeName = escapeHtml(labelDto.getLabelName());
		try {
			Label label = labelRepository.findByIdAndUser(labelDto.getId(), currentUser)
					.orElseThrow(() -> new LabelNotFoundException("Label not found with id: " + labelDto.getId()));
			// 检查重名（排除自身）
			if (!label.getLabelName().equals(safeName)
					&& labelRepository.existsByLabelNameAndUser(safeName, currentUser)) {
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
			List<Label> labelList = labelRepository.findAllByUserOrderByLabelName(currentUser);
			List<LabelDto> labelDtoList = labelList.stream()
					.map(this::getLabelDtoFromLabel)
					.toList();
			log.info(LabelUtils.LABEL_FETCH_SUCCESS, currentUser.getId());
			return labelDtoList;
		} catch (Exception ex) {
			log.error(LabelUtils.LABEL_FETCH_ERROR, currentUser.getId(), ex.getMessage());
			throw new LabelsNotFoundException(ex.getMessage());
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

