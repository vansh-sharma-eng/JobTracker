package com.jobtracker.service;

import com.jobtracker.exception.FileStorageException;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

@Service
public class FileStorageService {

    private static final Logger log = LoggerFactory.getLogger(FileStorageService.class);

    @Value("${app.uploads.dir}")
    private String uploadDir;

    @Value("${app.uploads.max-file-size-mb:5}")
    private long maxFileSizeMb = 5;

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".pdf", ".doc", ".docx", ".txt", ".rtf", ".odt", ".png", ".jpg", ".jpeg");

    private static final Set<String> ALLOWED_IMAGE_EXTENSIONS = Set.of(
            ".png", ".jpg", ".jpeg", ".webp", ".gif");

    private Path root;

    @PostConstruct
    public void init() {
        root = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new FileStorageException("Could not create upload directory", e);
        }
        if (!Paths.get(uploadDir).isAbsolute() || root.startsWith("/app") || root.startsWith("/tmp")) {
            log.warn("Uploads directory '{}' is on local/ephemeral storage; uploaded files will be lost on container restarts or redeploys unless backed by a persistent volume.", root);
        }
    }

    public String store(Long jobId, MultipartFile file) {
        String originalName = sanitizeAndValidateBase(file, "file");
        String extension = extractExtension(originalName);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new FileStorageException(
                    "File type not allowed. Allowed: pdf, doc, docx, txt, rtf, odt, png, jpg, jpeg");
        }
        verifyMagicBytes(file, extension);

        String storedName = UUID.randomUUID() + extension;
        String relativePath = jobId + "/" + storedName;
        saveFile(root.resolve(String.valueOf(jobId)), storedName, file, originalName);
        return relativePath;
    }

    public String storeProfileImage(MultipartFile file) {
        String originalName = sanitizeAndValidateBase(file, "avatar");
        String contentType = file.getContentType();
        if (contentType != null && !contentType.toLowerCase().startsWith("image/")) {
            throw new FileStorageException("Only image files are allowed for profile picture");
        }
        String extension = extractExtension(originalName);
        if (!ALLOWED_IMAGE_EXTENSIONS.contains(extension)) {
            throw new FileStorageException("Image type not allowed. Allowed: png, jpg, jpeg, webp, gif");
        }
        verifyMagicBytes(file, extension);

        String storedName = UUID.randomUUID() + extension;
        String relativePath = "avatars/" + storedName;
        saveFile(root.resolve("avatars"), storedName, file, originalName);
        return relativePath;
    }

    public void delete(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) return;
        try {
            Path target = root.resolve(relativePath).normalize();
            if (!target.startsWith(root)) {
                throw new FileStorageException("Invalid file path");
            }
            Files.deleteIfExists(target);
        } catch (IOException e) {
            throw new FileStorageException("Failed to delete file " + relativePath, e);
        }
    }

    public org.springframework.core.io.Resource loadAsResource(String relativePath) {
        try {
            Path target = root.resolve(relativePath).normalize();
            if (!target.startsWith(root)) {
                throw new FileStorageException("Invalid file path");
            }
            org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(target.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new FileStorageException("File not found: " + relativePath);
            }
            return resource;
        } catch (java.net.MalformedURLException e) {
            throw new FileStorageException("Invalid file path: " + relativePath, e);
        }
    }

    private String sanitizeAndValidateBase(MultipartFile file, String fallbackName) {
        if (file == null || file.isEmpty()) {
            throw new FileStorageException("Uploaded file is empty");
        }
        long maxBytes = maxFileSizeMb * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            throw new FileStorageException("File exceeds maximum allowed size of " + maxFileSizeMb + " MB");
        }
        String rawName = file.getOriginalFilename() == null ? fallbackName : file.getOriginalFilename();
        if (rawName.indexOf('\0') >= 0 || rawName.contains("..") || rawName.contains("/") || rawName.contains("\\")) {
            throw new FileStorageException("Filename contains invalid path sequence: " + rawName);
        }
        return StringUtils.cleanPath(rawName);
    }

    private String extractExtension(String originalName) {
        int dot = originalName.lastIndexOf('.');
        return dot >= 0 ? originalName.substring(dot).toLowerCase() : "";
    }

    private void saveFile(Path targetDir, String storedName, MultipartFile file, String originalName) {
        try {
            Files.createDirectories(targetDir);
            Path target = targetDir.resolve(storedName).normalize();
            if (!target.startsWith(root)) {
                throw new FileStorageException("Invalid target path");
            }
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new FileStorageException("Failed to store file " + originalName, e);
        }
    }

    private void verifyMagicBytes(MultipartFile file, String extension) {
        byte[] header = new byte[16];
        int read;
        try (InputStream in = file.getInputStream()) {
            read = in.read(header);
        } catch (IOException e) {
            throw new FileStorageException("Could not read uploaded file", e);
        }
        if (read <= 0) {
            throw new FileStorageException("Uploaded file is empty");
        }

        boolean valid = switch (extension) {
            case ".png" -> read >= 8
                    && (header[0] & 0xFF) == 0x89 && header[1] == 'P' && header[2] == 'N' && header[3] == 'G'
                    && header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A;
            case ".jpg", ".jpeg" -> read >= 3
                    && (header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8 && (header[2] & 0xFF) == 0xFF;
            case ".gif" -> read >= 6
                    && new String(header, 0, 6, StandardCharsets.US_ASCII).matches("GIF8[79]a");
            case ".webp" -> read >= 12
                    && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                    && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P';
            case ".pdf" -> read >= 5
                    && header[0] == '%' && header[1] == 'P' && header[2] == 'D' && header[3] == 'F' && header[4] == '-';
            case ".docx", ".odt" -> read >= 4
                    && header[0] == 'P' && header[1] == 'K'
                    && ((header[2] == 0x03 && header[3] == 0x04)
                        || (header[2] == 0x05 && header[3] == 0x06)
                        || (header[2] == 0x07 && header[3] == 0x08));
            case ".doc" -> read >= 8
                    && (header[0] & 0xFF) == 0xD0 && (header[1] & 0xFF) == 0xCF
                    && (header[2] & 0xFF) == 0x11 && (header[3] & 0xFF) == 0xE0
                    && (header[4] & 0xFF) == 0xA1 && (header[5] & 0xFF) == 0xB1
                    && (header[6] & 0xFF) == 0x1A && (header[7] & 0xFF) == 0xE1;
            case ".rtf" -> read >= 5
                    && new String(header, 0, 5, StandardCharsets.US_ASCII).equals("{\\rtf");
            case ".txt" -> hasNoNullBytes(header, read);
            default -> false;
        };

        if (!valid) {
            throw new FileStorageException("File contents do not match the declared extension " + extension);
        }
    }

    private boolean hasNoNullBytes(byte[] bytes, int len) {
        for (int i = 0; i < len; i++) {
            if (bytes[i] == 0) return false;
        }
        return true;
    }
}
