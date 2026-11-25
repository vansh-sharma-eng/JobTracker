package com.jobtracker.service;

import com.jobtracker.dto.response.JobApplicationResponse;
import com.jobtracker.entity.JobApplication;
import com.jobtracker.exception.ResourceNotFoundException;
import com.jobtracker.repository.JobApplicationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReminderService {

    private final JobApplicationRepository jobRepository;
    private final JobApplicationService jobApplicationService;

    private final org.springframework.beans.factory.ObjectProvider<org.springframework.mail.javamail.JavaMailSender> mailSenderProvider;

    @org.springframework.beans.factory.annotation.Value("${app.scheduling.enabled:true}")
    private boolean schedulingEnabled;

    @org.springframework.beans.factory.annotation.Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    @org.springframework.beans.factory.annotation.Value("${app.mail.from:no-reply@jobtracker.local}")
    private String mailFrom;

    /**
     * Daily 9:00 job: emails each user a digest of follow-ups that are due or overdue.
     * Needs MAIL_ENABLED=true plus SMTP settings (MAIL_HOST etc.); otherwise it only logs.
     */
    @Scheduled(cron = "${app.reminders.cron:0 0 9 * * ?}")
    @Transactional(readOnly = true)
    public void executeDailyReminderCheck() {
        if (!schedulingEnabled) return;
        LocalDate today = LocalDate.now();
        // Only the due rows are loaded (with their owner), not the whole table.
        List<JobApplication> dueJobs = jobRepository.findDueForReminder(
                today, List.of(JobApplication.JobStatus.REJECTED, JobApplication.JobStatus.OFFER));

        log.info("Reminder job: {} due follow-up(s) found for {}", dueJobs.size(), today);
        if (dueJobs.isEmpty()) return;

        org.springframework.mail.javamail.JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (!mailEnabled || sender == null) {
            log.info("Email reminders are disabled (set MAIL_ENABLED=true and SMTP settings to send them)");
            return;
        }

        Map<com.jobtracker.entity.User, List<JobApplication>> byUser = dueJobs.stream()
                .collect(Collectors.groupingBy(JobApplication::getUser));
        for (Map.Entry<com.jobtracker.entity.User, List<JobApplication>> e : byUser.entrySet()) {
            try {
                StringBuilder body = new StringBuilder("Hi ").append(e.getKey().getName()).append(",\n\nThese applications need a follow-up:\n\n");
                for (JobApplication j : e.getValue()) {
                    body.append("- ").append(j.getRole()).append(" at ").append(j.getCompanyName())
                            .append(" (").append(j.getStatus()).append("), follow up by ").append(j.getFollowUpDate()).append("\n");
                }
                body.append("\n- JobTracker");
                org.springframework.mail.SimpleMailMessage msg = new org.springframework.mail.SimpleMailMessage();
                msg.setFrom(mailFrom);
                msg.setTo(e.getKey().getEmail());
                msg.setSubject("JobTracker: " + e.getValue().size() + " follow-up(s) due");
                msg.setText(body.toString());
                sender.send(msg);
            } catch (Exception ex) {
                log.warn("Could not send reminder email: {}", ex.getClass().getSimpleName());
            }
        }
    }

    @Transactional(readOnly = true)
    public List<JobApplicationResponse> getUserReminders(Long userId) {
        LocalDate horizon = LocalDate.now().plusDays(7);
        return jobRepository.findByUserIdAndFollowUpDateLessThanEqualAndStatusNot(
                        userId, horizon, JobApplication.JobStatus.REJECTED)
                .stream()
                .filter(j -> j.getStatus() != JobApplication.JobStatus.OFFER)
                .map(jobApplicationService::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Map<String, String> getGoogleCalendarUrl(Long userId, Long jobId) {
        JobApplication job = jobRepository.findByIdAndUserId(jobId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Job application not found"));

        LocalDate date = job.getFollowUpDate() != null ? job.getFollowUpDate() : (job.getAppliedDate() != null ? job.getAppliedDate() : LocalDate.now());
        String dateStr = date.format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String startDateTime = dateStr + "T100000"; // floating local time (no Z)
        String endDateTime = dateStr + "T110000";

        String title = "Interview / Follow-up: " + job.getRole() + " at " + job.getCompanyName();
        String details = "Tracked via JobTracker.\nCompany: " + job.getCompanyName() +
                "\nRole: " + job.getRole() +
                "\nStatus: " + job.getStatus() +
                (job.getJobUrl() != null ? "\nURL: " + job.getJobUrl() : "") +
                (job.getNotes() != null ? "\nNotes: " + job.getNotes() : "");

        String url = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
                "&text=" + URLEncoder.encode(title, StandardCharsets.UTF_8) +
                "&dates=" + startDateTime + "/" + endDateTime +
                "&details=" + URLEncoder.encode(details, StandardCharsets.UTF_8) +
                "&location=" + URLEncoder.encode(job.getLocationType().name(), StandardCharsets.UTF_8);

        return Map.of("calendarUrl", url, "title", title);
    }

    @Transactional(readOnly = true)
    public String generateIcsContent(Long userId, Long jobId) {
        JobApplication job = jobRepository.findByIdAndUserId(jobId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Job application not found"));

        LocalDate date = job.getFollowUpDate() != null ? job.getFollowUpDate() : LocalDate.now();
        String dateStr = date.format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String stamp = java.time.ZonedDateTime.now(java.time.ZoneOffset.UTC)
                .format(DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'"));

        String[] lines = {
                "BEGIN:VCALENDAR",
                "VERSION:2.0",
                "PRODID:-//JobTracker//EN",
                "BEGIN:VEVENT",
                "UID:job-" + job.getId() + "@jobtracker.app",
                "DTSTAMP:" + stamp,
                "DTSTART:" + dateStr + "T100000",
                "DTEND:" + dateStr + "T110000",
                "SUMMARY:" + icsEscape(job.getRole() + " at " + job.getCompanyName() + " (" + job.getStatus() + ")"),
                "DESCRIPTION:" + icsEscape("Tracked via JobTracker\nStatus: " + job.getStatus()),
                "END:VEVENT",
                "END:VCALENDAR"
        };
        return String.join("\r\n", lines) + "\r\n"; // RFC 5545 requires CRLF
    }

    private static String icsEscape(String v) {
        if (v == null) return "";
        return v.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
                .replace("\r", "").replace("\n", "\\n");
    }
}
