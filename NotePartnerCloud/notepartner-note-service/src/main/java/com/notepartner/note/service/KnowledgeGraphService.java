package com.notepartner.note.service;

import com.notepartner.note.entity.Label;
import com.notepartner.note.entity.Note;
import com.notepartner.note.entity.SpecificNote;
import com.notepartner.note.entity.User;
import com.notepartner.note.repository.SpecificNoteRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/**
 * 知识图谱服务
 * 基于共同标签和笔记关联关系，生成节点(nodes)和连线(links)数据
 */
@Slf4j
@Service
public class KnowledgeGraphService {

    @Autowired
    private SpecificNoteRepository specificNoteRepository;

    /**
     * 生成用户的知识图谱数据
     *
     * @param user 当前用户
     * @return 包含 nodes 和 links 的图谱数据
     */
    public Map<String, Object> generateKnowledgeGraph(User user) {
        // 获取用户的所有笔记（包括标签）
        List<SpecificNote> notes = specificNoteRepository.findAllByUserIdAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(user.getId());

        Map<String, Object> graph = new HashMap<>();
        List<Map<String, Object>> nodes = new ArrayList<>();
        List<Map<String, Object>> links = new ArrayList<>();

        // 收集所有标签
        Map<Long, Map<String, Object>> labelNodes = new HashMap<>();
        Map<Long, Set<Long>> noteLabels = new HashMap<>();

        for (SpecificNote note : notes) {
            // 添加笔记节点
            Map<String, Object> noteNode = new HashMap<>();
            noteNode.put("id", "note_" + note.getCommonNote().getId());
            noteNode.put("type", "note");
            noteNode.put("label", truncateText(note.getCommonNote().getTitle(), 30));
            noteNode.put("content", truncateText(note.getCommonNote().getContent(), 100));
            noteNode.put("color", note.getColor());
            noteNode.put("size", calculateNodeSize(note));
            nodes.add(noteNode);

            // 收集笔记的标签
            Set<Long> noteLabelIds = new HashSet<>();
            if (note.getLabelSet() != null) {
                for (Label label : note.getLabelSet()) {
                    noteLabelIds.add(label.getId());

                    // 添加标签节点（如果不存在）
                    if (!labelNodes.containsKey(label.getId())) {
                        Map<String, Object> labelNode = new HashMap<>();
                        labelNode.put("id", "label_" + label.getId());
                        labelNode.put("type", "label");
                        labelNode.put("label", label.getLabelName());
                        labelNode.put("color", "#ff9800");
                        labelNode.put("size", 8);
                        labelNodes.put(label.getId(), labelNode);
                    }
                }
            }
            noteLabels.put(note.getCommonNote().getId(), noteLabelIds);
        }

        // 添加标签节点
        nodes.addAll(labelNodes.values());

        // 生成笔记之间的连接（基于共同标签）
        List<Long> noteIds = new ArrayList<>(noteLabels.keySet());
        for (int i = 0; i < noteIds.size(); i++) {
            for (int j = i + 1; j < noteIds.size(); j++) {
                Long noteId1 = noteIds.get(i);
                Long noteId2 = noteIds.get(j);
                Set<Long> labels1 = noteLabels.getOrDefault(noteId1, Collections.emptySet());
                Set<Long> labels2 = noteLabels.getOrDefault(noteId2, Collections.emptySet());

                // 计算共同标签数量
                Set<Long> commonLabels = new HashSet<>(labels1);
                commonLabels.retainAll(labels2);

                if (!commonLabels.isEmpty()) {
                    Map<String, Object> link = new HashMap<>();
                    link.put("source", "note_" + noteId1);
                    link.put("target", "note_" + noteId2);
                    link.put("type", "shared_labels");
                    link.put("weight", commonLabels.size());
                    link.put("label", commonLabels.size() + " 个共同标签");
                    links.add(link);
                }
            }
        }

        // 生成笔记与标签之间的连接
        for (Map.Entry<Long, Set<Long>> entry : noteLabels.entrySet()) {
            Long noteId = entry.getKey();
            for (Long labelId : entry.getValue()) {
                Map<String, Object> link = new HashMap<>();
                link.put("source", "note_" + noteId);
                link.put("target", "label_" + labelId);
                link.put("type", "has_label");
                link.put("weight", 1);
                links.add(link);
            }
        }

        graph.put("nodes", nodes);
        graph.put("links", links);
        graph.put("totalNotes", notes.size());
        graph.put("totalLabels", labelNodes.size());

        return graph;
    }

    /**
     * 截断文本
     */
    private String truncateText(String text, int maxLength) {
        if (text == null) return "";
        if (text.length() <= maxLength) return text;
        return text.substring(0, maxLength) + "...";
    }

    /**
     * 计算节点大小（基于内容长度）
     */
    private int calculateNodeSize(SpecificNote note) {
        int contentLength = 0;
        if (note.getCommonNote().getContent() != null) {
            contentLength = note.getCommonNote().getContent().length();
        }
        // 节点大小在 5-15 之间
        return Math.min(15, Math.max(5, 5 + contentLength / 200));
    }
}

