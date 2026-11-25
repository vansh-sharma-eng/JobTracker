package com.jobtracker.service;

import com.jobtracker.dto.response.AnalyticsResponse;
import com.jobtracker.entity.JobApplication;
import com.jobtracker.repository.JobApplicationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AnalyticsService {

    private final JobApplicationRepository jobRepository;

    private static LocalDate effectiveDate(JobApplication j) {
        if (j.getAppliedDate() != null) return j.getAppliedDate();
        return j.getCreatedAt() != null ? j.getCreatedAt().toLocalDate() : LocalDate.now();
    }

    private static boolean everReached(JobApplication j, JobApplication.JobStatus... targets) {
        java.util.Set<JobApplication.JobStatus> set = java.util.EnumSet.noneOf(JobApplication.JobStatus.class);
        set.addAll(java.util.Arrays.asList(targets));
        if (set.contains(j.getStatus())) return true;
        return j.getStatusHistory().stream().anyMatch(h -> set.contains(h.getNewStatus()));
    }

    private static double pct(long part, long whole) {
        return whole == 0 ? 0.0 : Math.round((part * 1000.0) / whole) / 10.0;
    }

    @Transactional(readOnly = true)
    public AnalyticsResponse getAnalytics(Long userId, int daysBack) {
        Specification<JobApplication> spec = (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
        LocalDate since = LocalDate.now().minusDays(Math.max(1, daysBack));
        // daysBack now filters EVERY metric, not just the line chart
        List<JobApplication> jobs = jobRepository.findAll(spec).stream()
                .filter(j -> !effectiveDate(j).isBefore(since))
                .collect(Collectors.toList());

        Map<String, Long> statusBreakdown = jobs.stream()
                .collect(Collectors.groupingBy(j -> j.getStatus().name(), Collectors.counting()));
        Map<String, Long> bySource = jobs.stream()
                .filter(j -> j.getSource() != null && !j.getSource().isBlank())
                .collect(Collectors.groupingBy(JobApplication::getSource, Collectors.counting()));
        Map<String, Long> byLocation = jobs.stream()
                .collect(Collectors.groupingBy(j -> j.getLocationType().name(), Collectors.counting()));

        long total = jobs.size();
        // "Applied" = anything that left the SAVED stage; stages use "ever reached" so history is not lost
        long applied = jobs.stream().filter(j -> j.getStatus() != JobApplication.JobStatus.SAVED).count();
        long reachedInterview = jobs.stream()
                .filter(j -> everReached(j, JobApplication.JobStatus.INTERVIEW, JobApplication.JobStatus.OFFER)).count();
        long reachedOffer = jobs.stream().filter(j -> everReached(j, JobApplication.JobStatus.OFFER)).count();
        long responded = jobs.stream()
                .filter(j -> everReached(j, JobApplication.JobStatus.INTERVIEW, JobApplication.JobStatus.OFFER, JobApplication.JobStatus.REJECTED))
                .count();

        double interviewRate = pct(reachedInterview, applied);
        double offerRate = pct(reachedOffer, applied);
        double responseRate = pct(responded, applied);
        double ghostRate = applied == 0 ? 0.0 : Math.max(0.0, Math.round((100.0 - responseRate) * 10.0) / 10.0);

        // Applications per day (by applied date)
        Map<String, Long> byDay = new java.util.TreeMap<>();
        for (JobApplication j : jobs) byDay.merge(effectiveDate(j).toString(), 1L, Long::sum);
        List<AnalyticsResponse.TimeSeriesPoint> series = byDay.entrySet().stream()
                .map(e -> AnalyticsResponse.TimeSeriesPoint.builder().date(e.getKey()).count(e.getValue()).build())
                .collect(Collectors.toList());

        // Last 6 weeks, bucketed by Monday so year boundaries are correct
        LocalDate thisMonday = LocalDate.now().with(TemporalAdjusters.previousOrSame(java.time.DayOfWeek.MONDAY));
        Map<LocalDate, Long> weekly = new LinkedHashMap<>();
        for (int i = 5; i >= 0; i--) weekly.put(thisMonday.minusWeeks(i), 0L);
        for (JobApplication j : jobs) {
            LocalDate monday = effectiveDate(j).with(TemporalAdjusters.previousOrSame(java.time.DayOfWeek.MONDAY));
            weekly.computeIfPresent(monday, (k, v) -> v + 1);
        }
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM d");
        List<AnalyticsResponse.WeeklyPoint> weeklyPoints = weekly.entrySet().stream()
                .map(e -> AnalyticsResponse.WeeklyPoint.builder().week("Wk of " + e.getKey().format(fmt)).count(e.getValue()).build())
                .collect(Collectors.toList());

        List<AnalyticsResponse.FunnelStage> funnel = List.of(
                AnalyticsResponse.FunnelStage.builder().stage("Saved").count(total).conversionRate(total == 0 ? 0.0 : 100.0)
                        .dropOffCount(Math.max(0, total - applied)).build(),
                AnalyticsResponse.FunnelStage.builder().stage("Applied").count(applied).conversionRate(pct(applied, total))
                        .dropOffCount(Math.max(0, applied - reachedInterview)).build(),
                AnalyticsResponse.FunnelStage.builder().stage("Interview").count(reachedInterview).conversionRate(pct(reachedInterview, applied))
                        .dropOffCount(Math.max(0, reachedInterview - reachedOffer)).build(),
                AnalyticsResponse.FunnelStage.builder().stage("Offer").count(reachedOffer).conversionRate(pct(reachedOffer, reachedInterview))
                        .dropOffCount(0).build()
        );

        // Insights computed ONLY from the user's own data
        List<String> insights = new ArrayList<>();
        if (total == 0) {
            insights.add("No applications in this period yet - add some to see insights.");
        } else {
            // Best-converting source (min 2 applications so one lucky hit doesn't dominate)
            Map<String, long[]> perSource = new HashMap<>(); // [applied, interviews]
            for (JobApplication j : jobs) {
                if (j.getSource() == null || j.getSource().isBlank() || j.getStatus() == JobApplication.JobStatus.SAVED) continue;
                long[] a = perSource.computeIfAbsent(j.getSource(), k -> new long[2]);
                a[0]++;
                if (everReached(j, JobApplication.JobStatus.INTERVIEW, JobApplication.JobStatus.OFFER)) a[1]++;
            }
            perSource.entrySet().stream()
                    .filter(e -> e.getValue()[0] >= 2)
                    .max(Comparator.comparingDouble(e -> (double) e.getValue()[1] / e.getValue()[0]))
                    .ifPresent(e -> insights.add("Best interview rate by source: " + e.getKey() + " ("
                            + pct(e.getValue()[1], e.getValue()[0]) + "% of " + e.getValue()[0] + " applications)."));

            long overdue = jobs.stream()
                    .filter(j -> j.getFollowUpDate() != null && !j.getFollowUpDate().isAfter(LocalDate.now()))
                    .filter(j -> j.getStatus() == JobApplication.JobStatus.APPLIED || j.getStatus() == JobApplication.JobStatus.INTERVIEW)
                    .count();
            if (overdue > 0) insights.add(overdue + " application(s) have a follow-up date that is due or overdue.");

            if (applied > 0 && responseRate < 20) {
                insights.add("Only " + responseRate + "% of your applications have had any response - consider tailoring your resume per role.");
            }
            long saved = total - applied;
            if (saved > 0) insights.add(saved + " job(s) are still in Saved - not applied to yet.");

            long remoteCount = jobs.stream().filter(j -> j.getLocationType() == JobApplication.LocationType.REMOTE).count();
            if (remoteCount > 0) insights.add("Remote roles are " + Math.round(remoteCount * 100.0 / total) + "% of your applications in this period.");
            if (insights.isEmpty()) insights.add("Keep tracking - more data will unlock more insights.");
        }

        return AnalyticsResponse.builder()
                .statusBreakdown(statusBreakdown)
                .applicationsOverTime(series)
                .applicationsPerWeek(weeklyPoints)
                .interviewRate(interviewRate)
                .offerRate(offerRate)
                .responseRate(responseRate)
                .ghostRate(ghostRate)
                .recruitmentFunnel(funnel)
                .actionableInsights(insights)
                .applicationsBySource(bySource)
                .applicationsByLocationType(byLocation)
                .build();
    }
}
