package com.notepartner.common.config;

import java.io.IOException;
import java.util.Collections;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.BeanProperty;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.deser.ContextualDeserializer;
import com.fasterxml.jackson.databind.type.TypeFactory;

/**
 * 支持 Feign 反序列化 Spring Data {@link Page} 接口为 {@link PageImpl}。
 * 使用 ContextualDeserializer 保留泛型类型，确保 content 列表反序列化为正确的元素类型。
 */
public class PageDeserializer extends JsonDeserializer<Page<?>> implements ContextualDeserializer {

    private JavaType contentType;

    public PageDeserializer() {
    }

    private PageDeserializer(JavaType contentType) {
        this.contentType = contentType;
    }

    @Override
    public Page<?> deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
        JsonNode node = p.getCodec().readTree(p);
        if (node == null || node.isMissingNode() || node.isNull()) {
            return new PageImpl<>(Collections.emptyList());
        }

        List<?> content = deserializeContent(node, p, ctxt);
        long totalElements = node.has("totalElements") ? node.get("totalElements").asLong() : content.size();
        int number = node.has("number") ? node.get("number").asInt() : 0;
        int size = node.has("size") ? node.get("size").asInt() : content.size();

        if (size < 1) {
            size = content.size();
        }
        return new PageImpl<>(content, PageRequest.of(Math.max(number, 0), size), totalElements);
    }

    @SuppressWarnings("unchecked")
    private List<?> deserializeContent(JsonNode node, JsonParser p, DeserializationContext ctxt) throws IOException {
        JsonNode contentNode = node.get("content");
        if (contentNode == null || contentNode.isNull() || !contentNode.isArray()) {
            return Collections.emptyList();
        }
        if (contentType == null) {
            return ctxt.readValue(contentNode.traverse(p.getCodec()),
                    TypeFactory.defaultInstance().constructCollectionType(List.class, Object.class));
        }
        JavaType listType = ctxt.getTypeFactory().constructCollectionType(List.class, contentType);
        return (List<?>) p.getCodec().readValue(contentNode.traverse(p.getCodec()), listType);
    }

    @Override
    public JsonDeserializer<?> createContextual(DeserializationContext ctxt, BeanProperty property) {
        JavaType wrapperType = property != null ? property.getType() : ctxt.getContextualType();
        if (wrapperType != null && wrapperType.containedTypeCount() > 0) {
            return new PageDeserializer(wrapperType.containedType(0));
        }
        return new PageDeserializer();
    }
}
