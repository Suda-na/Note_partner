package com.notepartner.common.config;

import java.io.IOException;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.databind.JsonSerializer;
import com.fasterxml.jackson.databind.SerializerProvider;

/**
 * 自定义 Spring Data {@link Page} 序列化器。
 *
 * <p>解决 Jackson 默认序列化 {@code PageImpl} 时遍历所有 getter，调用
 * {@code Unpaged.getOffset()} 抛出 {@link UnsupportedOperationException} 的问题。
 * 该问题常出现于 {@code R<Page<T>>} 响应中 Page 的 pageable 为 {@code Unpaged} 单例时。</p>
 *
 * <p>输出标准 Spring Data Page JSON 格式（content/totalElements/totalPages/number/size 等），
 * 但对 {@link Pageable} 进行安全处理：当 Pageable 为 {@code Unpaged} 时，
 * 不调用 {@code getOffset()}，直接输出 0，避免异常。</p>
 */
public class PageSerializer extends JsonSerializer<Page<?>> {

    @Override
    public void serialize(Page<?> page, JsonGenerator gen, SerializerProvider serializers) throws IOException {
        gen.writeStartObject();

        // content - 数据列表，委托给默认序列化器处理元素类型
        gen.writeObjectField("content", page.getContent());

        // pageable - 安全处理 Unpaged，避免 getOffset() 抛异常
        writePageable(gen, page.getPageable());

        // 分页元数据
        gen.writeNumberField("totalElements", page.getTotalElements());
        gen.writeNumberField("totalPages", page.getTotalPages());
        gen.writeNumberField("number", page.getNumber());
        gen.writeNumberField("size", page.getSize());
        gen.writeNumberField("numberOfElements", page.getNumberOfElements());
        gen.writeBooleanField("first", page.isFirst());
        gen.writeBooleanField("last", page.isLast());
        gen.writeBooleanField("empty", page.isEmpty());

        gen.writeEndObject();
    }

    /**
     * 安全序列化 Pageable。
     * Unpaged.getPageNumber() / getPageSize() 返回 0 不抛异常，
     * 但 Unpaged.getOffset() 会抛 UnsupportedOperationException，需通过 isPaged() 守卫。
     */
    private void writePageable(JsonGenerator gen, Pageable pageable) throws IOException {
        gen.writeObjectFieldStart("pageable");
        gen.writeNumberField("pageNumber", pageable.getPageNumber());
        gen.writeNumberField("pageSize", pageable.getPageSize());
        gen.writeNumberField("offset", pageable.isPaged() ? pageable.getOffset() : 0L);
        gen.writeBooleanField("paged", pageable.isPaged());
        gen.writeBooleanField("unpaged", !pageable.isPaged());
        gen.writeEndObject();
    }
}
