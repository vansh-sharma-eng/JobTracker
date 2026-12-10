package com.jobtracker.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobtracker.entity.JobApplication;
import com.jobtracker.repository.JobApplicationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ExportService {

    private final JobApplicationRepository jobRepository;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public byte[] exportCsv(Long userId) {
        Specification<JobApplication> spec = (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
        List<JobApplication> jobs = jobRepository.findAll(spec);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (PrintWriter writer = new PrintWriter(out, true, StandardCharsets.UTF_8)) {
            writer.println("Company,Role,Location,Salary,Applied Date,Status,Source,Follow Up Date,Tags,Notes");
            for (JobApplication job : jobs) {
                String tags = job.getTags().stream().map(t -> t.getName()).collect(Collectors.joining(";"));
                writer.println(String.join(",",
                        csv(job.getCompanyName()),
                        csv(job.getRole()),
                        csv(job.getLocationType().name()),
                        csv(job.getSalary()),
                        csv(job.getAppliedDate() == null ? "" : job.getAppliedDate().toString()),
                        csv(job.getStatus().name()),
                        csv(job.getSource()),
                        csv(job.getFollowUpDate() == null ? "" : job.getFollowUpDate().toString()),
                        csv(tags),
                        csv(job.getNotes())
                ));
            }
        }
        return out.toByteArray();
    }

    @Transactional(readOnly = true)
    public byte[] exportJson(Long userId) {
        Specification<JobApplication> spec = (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
        List<Map<String, Object>> payload = jobRepository.findAll(spec).stream().map(job -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", job.getId());
            item.put("companyName", job.getCompanyName());
            item.put("role", job.getRole());
            item.put("locationType", job.getLocationType().name());
            item.put("salary", job.getSalary());
            item.put("appliedDate", job.getAppliedDate());
            item.put("status", job.getStatus().name());
            item.put("source", job.getSource());
            item.put("jobUrl", job.getJobUrl());
            item.put("followUpDate", job.getFollowUpDate());
            item.put("tags", job.getTags().stream().map(t -> t.getName()).toList());
            item.put("notes", job.getNotes());
            item.put("createdAt", job.getCreatedAt());
            return item;
        }).toList();

        try {
            return objectMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(payload);
        } catch (IOException e) {
            throw new IllegalStateException("Could not export JSON", e);
        }
    }

    private String csv(String value) {
        if (value == null) return "";
        String escaped = value.replace("\"", "\"\"");
        if (escaped.contains(",") || escaped.contains("\n") || escaped.contains("\"")) {
            return "\"" + escaped + "\"";
        }
        return escaped;
    }
}
