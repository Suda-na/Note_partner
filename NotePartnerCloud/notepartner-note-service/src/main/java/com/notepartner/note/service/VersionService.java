package com.notepartner.note.service;

import com.notepartner.note.entity.NoteVersion;
import com.notepartner.note.entity.SpecificNote;
import com.notepartner.note.entity.Note;
import com.notepartner.note.repository.NoteVersionRepository;
import com.notepartner.note.repository.SpecificNoteRepository;
import com.notepartner.note.repository.NoteRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/**
 * 笔记版本历史服务
 * 负责保存版本快照、查询版本历史、回滚到指定版本
 */
@Slf4j
@Service
public class VersionService {

    @Autowired
    private NoteVersionRepository versionRepository;

    @Autowired
    private SpecificNoteRepository specificNoteRepository;

    @Autowired
    private NoteRepository noteRepository;

    /**
     * 保存笔记版本快照
     * 在笔记更新前调用，保存当前内容作为历史版本
     *
     * @param note    当前笔记（更新前的状态）
     * @param userId  操作用户ID
     * @param changeDescription 变更描述
     */
    @Transactional
    public void saveVersion(SpecificNote note, Long userId, String changeDescription) {
        try {
            Long noteId = note.getCommonNote().getId();
            
            // 获取当前最大版本号
            Integer maxVersion = versionRepository.findMaxVersionNumberByNoteId(noteId);
            int nextVersion = (maxVersion != null ? maxVersion : 0) + 1;

            // 获取笔记标题和内容
            String title = note.getCommonNote().getTitle();
            String content = note.getCommonNote().getContent();

            NoteVersion version = new NoteVersion(
                noteId,
                userId,
                nextVersion,
                title != null ? title : "",
                content != null ? content : "",
                changeDescription
            );

            versionRepository.save(version);
            log.info("保存笔记版本: noteId={}, version={}, userId={}", noteId, nextVersion, userId);
        } catch (Exception e) {
            // 版本保存失败不应影响笔记更新
            log.error("保存笔记版本失败: {}", e.getMessage(), e);
        }
    }

    /**
     * 创建笔记版本快照（按 commonNoteId）
     * 供协作服务调用：在内容同步后保存一个历史版本
     */
    @Transactional
    public NoteVersion createSnapshot(Long noteId, Long userId, String changeDescription) {
        Note commonNote = noteRepository.findById(noteId)
                .orElseThrow(() -> new RuntimeException("笔记不存在"));

        Integer maxVersion = versionRepository.findMaxVersionNumberByNoteId(noteId);
        int nextVersion = (maxVersion != null ? maxVersion : 0) + 1;

        NoteVersion version = new NoteVersion(
            noteId,
            userId,
            nextVersion,
            commonNote.getTitle() != null ? commonNote.getTitle() : "",
            commonNote.getContent() != null ? commonNote.getContent() : "",
            changeDescription
        );
        versionRepository.save(version);
        log.info("保存笔记版本快照: noteId={}, version={}, userId={}", noteId, nextVersion, userId);
        return version;
    }

    /**
     * 获取笔记的版本历史列表（分页）
     */
    public Page<NoteVersion> getVersionHistory(Long noteId, Pageable pageable) {
        return versionRepository.findByNoteIdOrderByVersionNumberDesc(noteId, pageable);
    }

    /**
     * 获取笔记的特定版本
     */
    public Optional<NoteVersion> getVersion(Long noteId, Integer versionNumber) {
        return versionRepository.findByNoteIdAndVersionNumber(noteId, versionNumber);
    }

    /**
     * 获取笔记的最新版本
     */
    public Optional<NoteVersion> getLatestVersion(Long noteId) {
        return versionRepository.findTopByNoteIdOrderByVersionNumberDesc(noteId);
    }

    /**
     * 获取笔记的版本数量
     */
    public long getVersionCount(Long noteId) {
        return versionRepository.countByNoteId(noteId);
    }

    /**
     * 回滚笔记到指定版本
     * 将指定版本的内容写回笔记，并保存一个新的版本快照记录回滚操作
     */
    @Transactional
    public NoteVersion rollbackToVersion(Long noteId, Integer targetVersionNumber, Long userId) {
        // 获取目标版本
        NoteVersion targetVersion = versionRepository.findByNoteIdAndVersionNumber(noteId, targetVersionNumber)
                .orElseThrow(() -> new RuntimeException("版本不存在"));

        // 获取笔记并更新内容
        SpecificNote specificNote = specificNoteRepository.findByCommonNoteId(noteId)
                .stream().findFirst()
                .orElseThrow(() -> new RuntimeException("笔记不存在"));
        Note commonNote = specificNote.getCommonNote();
        commonNote.setTitle(targetVersion.getTitle());
        commonNote.setContent(targetVersion.getContent());
        noteRepository.save(commonNote);

        // 保存回滚版本快照
        Integer maxVersion = versionRepository.findMaxVersionNumberByNoteId(noteId);
        int nextVersion = (maxVersion != null ? maxVersion : 0) + 1;
        NoteVersion rollbackVersion = new NoteVersion(
            noteId, userId, nextVersion,
            targetVersion.getTitle(), targetVersion.getContent(),
            "回滚到版本" + targetVersionNumber
        );
        return versionRepository.save(rollbackVersion);
    }
}

