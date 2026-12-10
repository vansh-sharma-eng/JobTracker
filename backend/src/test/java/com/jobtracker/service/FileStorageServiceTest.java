package com.jobtracker.service;

import com.jobtracker.exception.FileStorageException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class FileStorageServiceTest {

    @TempDir
    Path tempDir;

    private FileStorageService service;

    @BeforeEach
    void setUp() {
        service = new FileStorageService();
        ReflectionTestUtils.setField(service, "uploadDir", tempDir.toString());
        ReflectionTestUtils.setField(service, "maxFileSizeMb", 1L);
        service.init();
    }

    @Test
    void store_acceptsValidPdfAndPng_andUsesRandomUuidName() {
        MockMultipartFile pdf = new MockMultipartFile(
                "file", "resume.pdf", "application/pdf", "%PDF-1.5 content".getBytes());
        String pdfPath = service.store(42L, pdf);
        assertTrue(pdfPath.startsWith("42/"));
        assertTrue(pdfPath.endsWith(".pdf"));
        assertFalse(pdfPath.contains("resume"));

        MockMultipartFile png = new MockMultipartFile(
                "file", "avatar.png", "image/png", new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A});
        String imgPath = service.storeProfileImage(png);
        assertTrue(imgPath.startsWith("avatars/"));
        assertTrue(imgPath.endsWith(".png"));
    }

    @Test
    void store_rejectsSpoofedMagicBytes_disallowedExt_oversize_andPathTraversal() {
        MockMultipartFile fakePng = new MockMultipartFile(
                "file", "evil.png", "image/png", "<script>alert(1)</script>".getBytes());
        assertThrows(FileStorageException.class, () -> service.storeProfileImage(fakePng));

        MockMultipartFile fakePdf = new MockMultipartFile(
                "file", "fake.pdf", "application/pdf", "MZ\u0000\u0000".getBytes());
        assertThrows(FileStorageException.class, () -> service.store(1L, fakePdf));

        MockMultipartFile exe = new MockMultipartFile(
                "file", "payload.exe", "application/octet-stream", "MZ".getBytes());
        assertThrows(FileStorageException.class, () -> service.store(1L, exe));

        MockMultipartFile traversal = new MockMultipartFile(
                "file", "../secret.txt", "text/plain", "hello".getBytes());
        assertThrows(FileStorageException.class, () -> service.store(1L, traversal));

        byte[] overLimit = new byte[(1024 * 1024) + 10];
        overLimit[0] = '%'; overLimit[1] = 'P'; overLimit[2] = 'D'; overLimit[3] = 'F'; overLimit[4] = '-';
        MockMultipartFile bigPdf = new MockMultipartFile("file", "big.pdf", "application/pdf", overLimit);
        assertThrows(FileStorageException.class, () -> service.store(1L, bigPdf));
    }
}
