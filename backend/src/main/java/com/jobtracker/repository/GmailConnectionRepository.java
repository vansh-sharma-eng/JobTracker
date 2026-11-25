package com.jobtracker.repository;

import com.jobtracker.entity.GmailConnection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface GmailConnectionRepository extends JpaRepository<GmailConnection, Long> {
    Optional<GmailConnection> findByUserId(Long userId);
    @org.springframework.transaction.annotation.Transactional
    void deleteByUserId(Long userId);
}
