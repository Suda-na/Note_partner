package com.notepartner.auth.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

/**
 * 邮件服务
 * 负责发送验证码邮件
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${verification.code.sender}")
    private String sender;

    /**
     * 异步发送验证码邮件
     */
    @Async
    public void sendVerificationEmail(String to, String type, String code) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(sender);
            helper.setTo(to);
            helper.setSubject("NotePartner - " + type + "验证码");

            String htmlContent = buildVerificationEmailHtml(type, code);
            helper.setText(htmlContent, true);

            mailSender.send(message);
            log.info("验证码邮件发送成功: to={}, type={}", to, type);
        } catch (MessagingException e) {
            log.error("验证码邮件发送失败: to={}, error={}", to, e.getMessage());
            throw new RuntimeException("邮件发送失败", e);
        }
    }

    /**
     * 构建验证码邮件HTML内容
     */
    private String buildVerificationEmailHtml(String type, String code) {
        return String.format("""
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: Arial, sans-serif; background-color: #f5f5f5; padding: 20px; }
                        .container { max-width: 500px; margin: 0 auto; background: white; border-radius: 10px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
                        .header { text-align: center; margin-bottom: 30px; }
                        .header h1 { color: #333; font-size: 24px; }
                        .content { text-align: center; }
                        .code { font-size: 36px; font-weight: bold; color: #007bff; letter-spacing: 8px; margin: 20px 0; }
                        .info { color: #666; font-size: 14px; margin-top: 20px; }
                        .footer { text-align: center; margin-top: 30px; color: #999; font-size: 12px; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>NotePartner</h1>
                        </div>
                        <div class="content">
                            <p>您正在进行<strong>%s</strong>操作</p>
                            <p>您的验证码是：</p>
                            <div class="code">%s</div>
                            <p class="info">验证码有效期为5分钟，请及时使用。</p>
                            <p class="info">如非本人操作，请忽略此邮件。</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2024 NotePartner. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
                """, type, code);
    }
}
