package com.notepartner.note.utility;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import lombok.extern.slf4j.Slf4j;

/**
 * AES-GCM 加密/解密工具类（修复 4.9：加密存储 SMTP 密码等敏感配置）
 * 
 * 使用 AES/GCM/NoPadding 模式，提供认证加密（AEAD），
 * 确保密文完整性的同时保护敏感数据的机密性。
 */
@Slf4j
public class CryptoUtils {

    private static final String ALGORITHM = "AES/GCM/NoPadding";
    private static final int TAG_LENGTH_BIT = 128;
    private static final int IV_LENGTH_BYTE = 12;
    private static final String ENCRYPTED_PREFIX = "{AES}";
    private static final String AES_ALGORITHM = "AES";

    private CryptoUtils() {
        // 工具类禁止实例化
    }

    /**
     * 生成随机 AES 密钥（256 位）
     * @return Base64 编码的密钥字符串
     */
    public static String generateKey() {
        try {
            KeyGenerator keyGen = KeyGenerator.getInstance(AES_ALGORITHM);
            keyGen.init(256, new SecureRandom());
            SecretKey secretKey = keyGen.generateKey();
            return Base64.getEncoder().encodeToString(secretKey.getEncoded());
        } catch (Exception e) {
            throw new RuntimeException("生成 AES 密钥失败", e);
        }
    }

    /**
     * 加密字符串
     * @param plaintext 明文
     * @param base64Key Base64 编码的 AES 密钥
     * @return 带前缀的密文（格式：{AES}Base64(iv + ciphertext)）
     */
    public static String encrypt(String plaintext, String base64Key) {
        if (plaintext == null || plaintext.isEmpty()) {
            return plaintext;
        }
        try {
            SecretKey secretKey = decodeKey(base64Key);
            byte[] iv = generateIv();
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.ENCRYPT_MODE, secretKey, new GCMParameterSpec(TAG_LENGTH_BIT, iv));
            byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            // 将 IV 和密文拼接后 Base64 编码
            byte[] combined = new byte[iv.length + ciphertext.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(ciphertext, 0, combined, iv.length, ciphertext.length);
            return ENCRYPTED_PREFIX + Base64.getEncoder().encodeToString(combined);
        } catch (Exception e) {
            log.error("加密失败: {}", e.getMessage());
            throw new RuntimeException("加密失败", e);
        }
    }

    /**
     * 解密字符串
     * @param ciphertext 带前缀的密文（格式：{AES}Base64(iv + ciphertext)）
     * @param base64Key Base64 编码的 AES 密钥
     * @return 明文
     */
    public static String decrypt(String ciphertext, String base64Key) {
        if (ciphertext == null || ciphertext.isEmpty()) {
            return ciphertext;
        }
        if (!ciphertext.startsWith(ENCRYPTED_PREFIX)) {
            // 非加密格式，直接返回（兼容旧的明文数据）
            return ciphertext;
        }
        try {
            SecretKey secretKey = decodeKey(base64Key);
            String base64Data = ciphertext.substring(ENCRYPTED_PREFIX.length());
            byte[] combined = Base64.getDecoder().decode(base64Data);
            // 分离 IV 和密文
            byte[] iv = new byte[IV_LENGTH_BYTE];
            byte[] encrypted = new byte[combined.length - IV_LENGTH_BYTE];
            System.arraycopy(combined, 0, iv, 0, IV_LENGTH_BYTE);
            System.arraycopy(combined, IV_LENGTH_BYTE, encrypted, 0, encrypted.length);
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.DECRYPT_MODE, secretKey, new GCMParameterSpec(TAG_LENGTH_BIT, iv));
            byte[] decrypted = cipher.doFinal(encrypted);
            return new String(decrypted, StandardCharsets.UTF_8);
        } catch (Exception e) {
            log.error("解密失败: {}", e.getMessage());
            throw new RuntimeException("解密失败", e);
        }
    }

    /**
     * 判断字符串是否为加密格式
     */
    public static boolean isEncrypted(String value) {
        return value != null && value.startsWith(ENCRYPTED_PREFIX);
    }

    /**
     * 从 Base64 字符串还原 SecretKey
     */
    private static SecretKey decodeKey(String base64Key) {
        byte[] keyBytes = Base64.getDecoder().decode(base64Key);
        return new SecretKeySpec(keyBytes, AES_ALGORITHM);
    }

    /**
     * 生成随机 IV（初始化向量）
     */
    private static byte[] generateIv() {
        byte[] iv = new byte[IV_LENGTH_BYTE];
        new SecureRandom().nextBytes(iv);
        return iv;
    }
}

