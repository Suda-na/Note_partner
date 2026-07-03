package com.notepartner.services;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class EmailService {

    @Value("${verification.code.sender}")
    private String senderEmail;

    private final JavaMailSender mailSender;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    /**
     * 发送 HTML 格式邮件
     */
    public boolean sendHtmlEmail(String to, String subject, String htmlContent) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(senderEmail);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(htmlContent, true);
            mailSender.send(message);
            log.info("邮件发送成功: to={}, subject={}", to, subject);
            return true;
        } catch (MessagingException e) {
            log.error("邮件发送失败: to={}, error={}", to, e.getMessage());
            return false;
        }
    }

    /**
     * 发送验证码邮件（注册/修改密码）
     */
    public boolean sendVerificationCode(String to, String code, String purpose) {
        String subject = "NotePartner - " + purpose + "验证码";
        String htmlContent = buildVerificationCodeHtml(code, purpose);
        return sendHtmlEmail(to, subject, htmlContent);
    }

    private String buildVerificationCodeHtml(String code, String purpose) {
        return """
            <div style="max-width:600px;margin:0 auto;padding:20px;background:#f5f5f5;border-radius:8px;">
                <div style="background:#fff;padding:30px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.1);">
                    <h2 style="color:#2F80ED;margin-bottom:20px;">NotePartner 验证码</h2>
                    <p style="color:#666;font-size:14px;">您正在进行<strong>%s</strong>操作，验证码为：</p>
                    <div style="background:#e8f4fd;padding:15px;border-radius:6px;text-align:center;margin:20px 0;">
                        <span style="font-size:32px;font-weight:bold;color:#2F80ED;letter-spacing:4px;">%s</span>
                    </div>
                    <p style="color:#999;font-size:12px;">验证码5分钟内有效，请勿泄露给他人。如非本人操作，请忽略此邮件。</p>
                    <hr style="border:none;border-top:1px solid #eee;margin:20px 0;">
                    <p style="color:#999;font-size:12px;text-align:center;">NotePartner 协作式笔记管理系统</p>
                </div>
            </div>
            """.formatted(purpose, code);
    }
}
