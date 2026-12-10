package com.jobtracker.service;

import com.jobtracker.dto.request.SimulateEmailRequest;
import com.jobtracker.dto.response.GmailStatusResponse;
import com.jobtracker.dto.response.GmailSyncResultResponse;
import com.jobtracker.entity.GmailConnection;
import com.jobtracker.entity.GmailProcessedMessage;
import com.jobtracker.entity.JobApplication;
import com.jobtracker.entity.StatusHistory;
import com.jobtracker.exception.BadRequestException;
import com.jobtracker.repository.GmailConnectionRepository;
import com.jobtracker.repository.GmailProcessedMessageRepository;
import com.jobtracker.repository.JobApplicationRepository;
import com.jobtracker.repository.StatusHistoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class GmailService {

    private static final String SEARCH_QUERY =
            "newer_than:30d -in:sent (interview OR offer OR unfortunately OR \"your application\" "
          + "OR \"next steps\" OR \"regret to inform\" OR \"phone screen\" OR \"coding challenge\" OR \"not moving forward\")";
    private static final int MAX_MESSAGES_PER_SCAN = 40;

    private final JobApplicationRepository jobRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final GmailConnectionRepository connectionRepository;
    private final GmailProcessedMessageRepository processedRepository;
    private final GmailApiClient gmailApi;
    private final SecretBox secretBox;
    private final org.springframework.transaction.support.TransactionTemplate tx;

    @Value("${app.gmail.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    @Value("${app.jwt.secret}")
    private String stateSecret;

    @Value("${app.scheduling.enabled:true}")
    private boolean schedulingEnabled;

    /**
     * The OAuth "state" is a signed, self-contained value (userId.expiry.nonce.signature) instead of an
     * in-memory map, so the callback works even if it lands on a different backend instance.
     */
    private record PendingState(Long userId, Instant expiresAt) {}
    private final SecureRandom random = new SecureRandom();

    private String sign(String payload) {
        try {
            javax.crypto.Mac mac = javax.crypto.Mac.getInstance("HmacSHA256");
            byte[] key = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(("gmail-oauth-state:" + stateSecret).getBytes(java.nio.charset.StandardCharsets.UTF_8));
            mac.init(new javax.crypto.spec.SecretKeySpec(key, "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(mac.doFinal(payload.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Cannot sign OAuth state", e);
        }
    }

    private String newState(Long userId) {
        byte[] raw = new byte[12];
        random.nextBytes(raw);
        String payload = userId + "." + Instant.now().plusSeconds(600).getEpochSecond() + "."
                + Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        return payload + "." + sign(payload);
    }

    /** Returns the user the state was issued to, or null if it is forged, malformed or expired. */
    private PendingState parseState(String state) {
        if (state == null) return null;
        String[] parts = state.split("\\.");
        if (parts.length != 4) return null;
        String payload = parts[0] + "." + parts[1] + "." + parts[2];
        if (!java.security.MessageDigest.isEqual(
                sign(payload).getBytes(java.nio.charset.StandardCharsets.UTF_8),
                parts[3].getBytes(java.nio.charset.StandardCharsets.UTF_8))) {
            return null;
        }
        try {
            Instant expires = Instant.ofEpochSecond(Long.parseLong(parts[1]));
            if (expires.isBefore(Instant.now())) return null;
            return new PendingState(Long.valueOf(parts[0]), expires);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    // ---------------- Connection (real Google OAuth) ----------------

    public GmailStatusResponse getStatus(Long userId) {
        boolean configured = gmailApi.isConfigured();
        Optional<GmailConnection> conn = connectionRepository.findByUserId(userId);
        if (conn.isPresent()) {
            GmailConnection c = conn.get();
            return GmailStatusResponse.builder()
                    .connected(true)
                    .configured(configured)
                    .email(c.getGmailEmail())
                    .lastSyncAt(c.getLastSyncAt())
                    .totalEmailsParsed(c.getTotalScanned())
                    .totalStatusUpdatesMade(c.getTotalUpdates())
                    .mode("CONNECTED")
                    .message("Connected. Scan reads recent job-related emails (read-only) and updates matching applications.")
                    .build();
        }
        return GmailStatusResponse.builder()
                .connected(false)
                .configured(configured)
                .mode(configured ? "READY_TO_CONNECT" : "NOT_CONFIGURED")
                .message(configured
                        ? "Not connected. Click Connect Gmail to grant read-only access."
                        : "The server has no Google OAuth credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET), so Gmail cannot be connected.")
                .build();
    }

    public Map<String, String> createAuthUrl(Long userId) {
        if (!gmailApi.isConfigured()) {
            throw new BadRequestException("Gmail is not configured on the server (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)");
        }
        return Map.of("url", gmailApi.buildAuthUrl(newState(userId)));
    }

    /** Called by Google's redirect. Returns the frontend URL to send the browser to. */
    @Transactional
    public String handleCallback(String code, String state, String error) {
        String base = frontendUrl.endsWith("/") ? frontendUrl : frontendUrl + "/";
        PendingState pending = parseState(state);
        if (error != null || code == null || pending == null || pending.expiresAt().isBefore(Instant.now())) {
            return base + "?gmail=error";
        }
        try {
            GmailApiClient.Tokens tokens = gmailApi.exchangeCode(code);
            if (tokens.refreshToken().isBlank()) {
                return base + "?gmail=error";
            }
            String email = gmailApi.profileEmail(tokens.accessToken());
            GmailConnection conn = connectionRepository.findByUserId(pending.userId())
                    .orElseGet(() -> GmailConnection.builder().userId(pending.userId()).build());
            conn.setGmailEmail(email);
            conn.setRefreshTokenEnc(secretBox.encrypt(tokens.refreshToken()));
            connectionRepository.save(conn);
            return base + "?gmail=connected";
        } catch (Exception e) {
            log.warn("Gmail OAuth callback failed: {}", e.getClass().getSimpleName());
            return base + "?gmail=error";
        }
    }

    @Transactional
    public GmailStatusResponse disconnect(Long userId) {
        connectionRepository.deleteByUserId(userId);
        processedRepository.deleteByUserId(userId);
        return getStatus(userId);
    }

    @Transactional
    public void revokeAndDisconnect(Long userId) {
        connectionRepository.findByUserId(userId).ifPresent(conn -> {
            try {
                String token = secretBox.decrypt(conn.getRefreshTokenEnc());
                gmailApi.revokeToken(token);
            } catch (Exception e) {
                log.debug("Could not revoke Gmail token for user {}: {}", userId, e.getMessage());
            }
        });
        connectionRepository.deleteByUserId(userId);
        processedRepository.deleteByUserId(userId);
    }

    // ---------------- Real inbox scan ----------------

    public GmailSyncResultResponse scanInbox(Long userId) {
        GmailConnection conn = connectionRepository.findByUserId(userId)
                .orElseThrow(() -> new BadRequestException("Gmail is not connected. Click Connect Gmail first."));

        String accessToken;
        try {
            accessToken = gmailApi.refreshAccessToken(secretBox.decrypt(conn.getRefreshTokenEnc()));
        } catch (GmailApiClient.InvalidGrantException e) {
            disconnect(userId);
            throw new BadRequestException("Gmail access was revoked. Please connect Gmail again.");
        } catch (IllegalStateException e) {
            throw new BadRequestException("Could not talk to Google: " + e.getMessage());
        }

        List<GmailSyncResultResponse.UpdateItem> updates = new ArrayList<>();
        int scanned = 0;
        try {
            List<JobApplication> jobs = jobRepository.findByUserId(userId);
            for (String id : gmailApi.listMessageIds(accessToken, SEARCH_QUERY, MAX_MESSAGES_PER_SCAN)) {
                if (processedRepository.existsByUserIdAndMessageId(userId, id)) continue;
                GmailApiClient.GmailMessage msg = gmailApi.getMessage(accessToken, id);
                scanned++;

                ClassificationResult cls = classifyEmail(msg.subject(), msg.body());
                if (cls.status != null) {
                    JobApplication job = findMatchingJob(jobs, msg.from(), msg.subject(), msg.body());
                    if (job != null && shouldApply(job.getStatus(), cls.status)) {
                        GmailSyncResultResponse.UpdateItem item = tx.execute(status -> applyStatus(job.getId(), cls, msg.subject()));
                        if (item != null) {
                            updates.add(item);
                            job.setStatus(cls.status); // keep the in-memory list in step for later emails in this scan
                        }
                    }
                }
                try {
                    processedRepository.save(GmailProcessedMessage.builder().userId(userId).messageId(id).build());
                } catch (org.springframework.dao.DataIntegrityViolationException dup) {
                    // another scan (manual vs hourly) already recorded this message - fine
                }
            }
        } catch (IllegalStateException e) {
            throw new BadRequestException("Gmail scan failed: " + e.getMessage());
        }

        conn.setLastSyncAt(LocalDateTime.now());
        conn.setTotalScanned(conn.getTotalScanned() + scanned);
        conn.setTotalUpdates(conn.getTotalUpdates() + updates.size());
        connectionRepository.save(conn);

        return GmailSyncResultResponse.builder()
                .emailsScanned(scanned)
                .statusUpdatesApplied(updates.size())
                .updates(updates)
                .message(updates.isEmpty()
                        ? "Scanned " + scanned + " new email(s). No application status changes detected."
                        : "Scanned " + scanned + " new email(s) and updated " + updates.size() + " application(s).")
                .build();
    }

    /** Hourly background scan for everyone who connected Gmail. */
    @Scheduled(cron = "${app.gmail.auto-scan-cron:0 15 * * * ?}")
    public void autoScanAll() {
        if (!schedulingEnabled || !gmailApi.isConfigured()) return;
        for (GmailConnection c : connectionRepository.findAll()) {
            try {
                scanInbox(c.getUserId());
            } catch (Exception e) {
                log.warn("Auto Gmail scan failed for a user: {}", e.getMessage());
            }
        }
    }

    /** Never downgrade: an OFFER is final, and an unchanged status is not an update. */
    private boolean shouldApply(JobApplication.JobStatus current, JobApplication.JobStatus target) {
        if (current == target) return false;
        if (current == JobApplication.JobStatus.OFFER) return false;
        if (target == JobApplication.JobStatus.INTERVIEW && current == JobApplication.JobStatus.REJECTED) return false;
        return true;
    }

    private GmailSyncResultResponse.UpdateItem applyStatus(Long jobId, ClassificationResult cls, String subject) {
        JobApplication job = jobRepository.findById(jobId).orElse(null);
        if (job == null || !shouldApply(job.getStatus(), cls.status)) return null;
        JobApplication.JobStatus old = job.getStatus();
        job.setStatus(cls.status);
        jobRepository.save(job);
        statusHistoryRepository.save(StatusHistory.builder()
                .jobApplication(job).oldStatus(old).newStatus(cls.status).build());
        return GmailSyncResultResponse.UpdateItem.builder()
                .jobId(job.getId())
                .companyName(job.getCompanyName())
                .previousStatus(old.name())
                .newStatus(cls.status.name())
                .emailSubject(subject)
                .confidence(cls.confidence)
                .build();
    }

    // ---------------- Paste-an-email classifier (works without Gmail) ----------------

    @Transactional
    public GmailSyncResultResponse processSimulatedEmail(Long userId, SimulateEmailRequest req) {

        ClassificationResult classification = classifyEmail(req.getSubject(), req.getBody());
        List<GmailSyncResultResponse.UpdateItem> updates = new ArrayList<>();

        if (classification.status != null) {
            List<JobApplication> userJobs = jobRepository.findByUserId(userId);
            JobApplication matchedJob = findMatchingJob(userJobs, req.getFromEmail(), req.getSubject(), req.getBody());

            if (matchedJob != null && matchedJob.getStatus() != classification.status) {
                JobApplication.JobStatus oldStatus = matchedJob.getStatus();
                matchedJob.setStatus(classification.status);
                jobRepository.save(matchedJob);

                StatusHistory history = StatusHistory.builder()
                        .jobApplication(matchedJob)
                        .oldStatus(oldStatus)
                        .newStatus(classification.status)
                        .build();
                statusHistoryRepository.save(history);

                updates.add(GmailSyncResultResponse.UpdateItem.builder()
                        .jobId(matchedJob.getId())
                        .companyName(matchedJob.getCompanyName())
                        .previousStatus(oldStatus.name())
                        .newStatus(classification.status.name())
                        .emailSubject(req.getSubject())
                        .confidence(classification.confidence)
                        .build());

            }
        }

        return GmailSyncResultResponse.builder()
                .emailsScanned(1)
                .statusUpdatesApplied(updates.size())
                .updates(updates)
                .message(updates.isEmpty()
                        ? "Email classified as " + (classification.status != null ? classification.status : "NEUTRAL") + ", but no tracked application matched the company in the email (or its status already matches)."
                        : "Match found! Auto-updated application for " + updates.get(0).getCompanyName() + " to " + updates.get(0).getNewStatus())
                .build();
    }

    private static class ClassificationResult {
        JobApplication.JobStatus status;
        String confidence;

        ClassificationResult(JobApplication.JobStatus status, String confidence) {
            this.status = status;
            this.confidence = confidence;
        }
    }

    private ClassificationResult classifyEmail(String subject, String body) {
        String combined = (subject + " " + body).toLowerCase();

        // 1. Rejection detection
        List<String> rejectionPhrases = List.of(
                "unfortunately", "not moving forward", "other candidates",
                "pursuing other applicants", "decided not to proceed",
                "regret to inform", "unable to offer you an interview",
                "at this time we have chosen"
        );
        for (String phrase : rejectionPhrases) {
            if (combined.contains(phrase)) {
                return new ClassificationResult(JobApplication.JobStatus.REJECTED, "96% Confidence (Rejection keywords detected)");
            }
        }

        // 2. Offer detection
        List<String> offerPhrases = List.of(
                "offer letter", "offer of employment", "pleased to offer",
                "congratulations on your offer", "we would like to extend an offer"
        );
        for (String phrase : offerPhrases) {
            if (combined.contains(phrase)) {
                return new ClassificationResult(JobApplication.JobStatus.OFFER, "99% Confidence (Offer keywords detected)");
            }
        }

        // 3. Interview detection
        List<String> interviewPhrases = List.of(
                "interview invitation", "schedule an interview", "phone screen",
                "technical round", "chat with our team", "next step in the interview process",
                "availability for a 30-minute", "coding challenge", "interview with"
        );
        for (String phrase : interviewPhrases) {
            if (combined.contains(phrase)) {
                return new ClassificationResult(JobApplication.JobStatus.INTERVIEW, "95% Confidence (Interview invitation detected)");
            }
        }

        return new ClassificationResult(null, "Unclassified / Neutral");
    }

    private JobApplication findMatchingJob(List<JobApplication> jobs, String from, String subject, String body) {
        String text = (from + " " + subject + " " + body).toLowerCase();

        for (JobApplication job : jobs) {
            String company = job.getCompanyName().toLowerCase().trim();
            if (company.length() > 2 && text.contains(company)) {
                return job;
            }
        }

        // No company named in the email -> do not guess; an unrelated application must never be changed.
        return null;
    }
}
