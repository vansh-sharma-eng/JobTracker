package com.jobtracker.repository;

import com.jobtracker.entity.GmailProcessedMessage;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GmailProcessedMessageRepository extends JpaRepository<GmailProcessedMessage, Long> {
    boolean existsByUserIdAndMessageId(Long userId, String messageId);
    @org.springframework.transaction.annotation.Transactional
    void deleteByUserId(Long userId);
}
