package com.jobtracker.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class DefaultEmailService implements EmailService {

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final RestClient restClient = RestClient.create();

    @Value("${app.email.provider:resend}")
    private String provider;

    @Value("${app.email.api-key:}")
    private String apiKey;

    @Value("${app.email.from:${app.mail.from:no-reply@jobtracker.local}}")
    private String fromAddress;

    @Value("${app.mail.enabled:false}")
    private boolean smtpEnabled;

    @Override
    @Async
    public void send(String to, String subject, String body) {
        if (apiKey != null && !apiKey.isBlank()) {
            sendViaHttpApi(to, subject, body);
            return;
        }
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (smtpEnabled && sender != null) {
            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                msg.setFrom(fromAddress);
                msg.setTo(to);
                msg.setSubject(subject);
                msg.setText(body);
                sender.send(msg);
            } catch (Exception e) {
                log.warn("Could not send email via SMTP: {}", e.getClass().getSimpleName());
            }
            return;
        }
        log.warn("Email delivery is not configured; skipping send");
    }

    private void sendViaHttpApi(String to, String subject, String body) {
        try {
            if ("brevo".equalsIgnoreCase(provider.trim())) {
                restClient.post()
                        .uri("https://api.brevo.com/v3/smtp/email")
                        .header("api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of(
                                "sender", Map.of("email", fromAddress),
                                "to", List.of(Map.of("email", to)),
                                "subject", subject,
                                "textContent", body))
                        .retrieve()
                        .toBodilessEntity();
            } else {
                restClient.post()
                        .uri("https://api.resend.com/emails")
                        .header("Authorization", "Bearer " + apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of(
                                "from", fromAddress,
                                "to", List.of(to),
                                "subject", subject,
                                "text", body))
                        .retrieve()
                        .toBodilessEntity();
            }
        } catch (Exception e) {
            log.warn("Could not send email via {}: {}", provider, e.getClass().getSimpleName());
        }
    }
}
