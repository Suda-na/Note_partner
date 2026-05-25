package com.notepartner.services;

import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.notepartner.dto.LabelDto;
import com.notepartner.entities.Label;
import com.notepartner.entities.User;
import com.notepartner.exceptions.labels.LabelAlreadyExistException;
import com.notepartner.exceptions.labels.LabelNotDeletedException;
import com.notepartner.exceptions.labels.LabelNotPersistedException;
import com.notepartner.exceptions.labels.LabelNotUpdatedException;
import com.notepartner.exceptions.labels.LabelsNotFoundException;
import com.notepartner.repositories.LabelRepository;
import com.notepartner.repositories.SpecificNoteRepository;
import com.notepartner.utility.LabelUtils;

import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class LabelService {

	@Autowired
	private LabelRepository labelRepository;

	@Autowired
	private SpecificNoteRepository specificNoteRepository;

	@Transactional
	public LabelDto createNewLabel(LabelDto labelDto, User currentUser) {
		if (labelRepository.existsByLabelNameAndUser(labelDto.getLabelName(), currentUser)) {
			log.error(LabelUtils.LABEL_ALREADY_EXIST_ERROR, labelDto.getLabelName());
			throw new LabelAlreadyExistException();
		}
		try {
			Label label = Label.builder()
					.labelName(labelDto.getLabelName())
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

	@Transactional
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

	@Transactional
	public LabelDto editLabel(LabelDto labelDto, User currentUser) {
		try {
			Label label = labelRepository.findByIdAndUser(labelDto.getId(), currentUser);
			label.setLabelName(labelDto.getLabelName());
			label.setImportant(labelDto.isImportant());
			Label savedLabel = labelRepository.save(label);
			log.info(LabelUtils.LABEL_UPDATE_SUCCESS, savedLabel.getId());
			return getLabelDtoFromLabel(savedLabel);
		} catch (Exception ex) {
			log.error(LabelUtils.LABEL_UPDATE_ERROR, labelDto.getId(), ex.getMessage());
			throw new LabelNotUpdatedException(ex.getMessage());
		}
	}

	@Transactional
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
		if (!savedLabel.getCreatedAt().equals(savedLabel.getUpdatedAt())) {
			labelDto.setUpdatedAt(savedLabel.getUpdatedAt());
		}
		return labelDto;
	}

}
