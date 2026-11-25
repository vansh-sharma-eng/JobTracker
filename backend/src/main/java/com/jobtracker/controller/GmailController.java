package com.jobtracker.controller;

import com.jobtracker.dto.request.SimulateEmailRequest;
import com.jobtracker.dto.response.GmailStatusResponse;
import com.jobtracker.dto.response.GmailSyncResultResponse;
import com.jobtracker.security.CurrentUser;
import com.jobtracker.service.GmailService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/integrations/gmail")
@RequiredArgsConstructor
@Tag(name = "Gmail Integration", description = "OAuth Gmail inbox scanning and auto-status detection")
public class GmailController {

    private final GmailService gmailService;

    @GetMapping("/status")
    @Operation(summary = "Get current user Gmail connection and sync statistics")
    public ResponseEntity<GmailStatusResponse> getStatus() {
        return ResponseEntity.ok(gmailService.getStatus(CurrentUser.id()));
    }

    @GetMapping("/auth-url")
    @Operation(summary = "Get the Google consent URL to connect Gmail (read-only)")
    public ResponseEntity<java.util.Map<String, String>> authUrl() {
        return ResponseEntity.ok(gmailService.createAuthUrl(CurrentUser.id()));
    }

    /** Google redirects the browser here (no JWT available), so this path is public; it is protected by the OAuth state value. */
    @GetMapping("/callback")
    @Operation(summary = "OAuth redirect target")
    public ResponseEntity<Void> callback(@RequestParam(required = false) String code,
                                         @RequestParam(required = false) String state,
                                         @RequestParam(required = false) String error) {
        String redirect = gmailService.handleCallback(code, state, error);
        return ResponseEntity.status(302).location(java.net.URI.create(redirect)).build();
    }

    @PostMapping("/disconnect")
    @Operation(summary = "Disconnect Gmail and forget the stored token")
    public ResponseEntity<GmailStatusResponse> disconnect() {
        return ResponseEntity.ok(gmailService.disconnect(CurrentUser.id()));
    }

    @PostMapping("/scan")
    @Operation(summary = "Trigger on-demand inbox scan and auto-update application statuses")
    public ResponseEntity<GmailSyncResultResponse> scanInbox() {
        return ResponseEntity.ok(gmailService.scanInbox(CurrentUser.id()));
    }

    @PostMapping("/simulate")
    @Operation(summary = "Simulate an incoming email (interview invite, rejection, or offer) to test auto-detection")
    public ResponseEntity<GmailSyncResultResponse> simulateEmail(@Valid @RequestBody SimulateEmailRequest request) {
        return ResponseEntity.ok(gmailService.processSimulatedEmail(CurrentUser.id(), request));
    }
}
