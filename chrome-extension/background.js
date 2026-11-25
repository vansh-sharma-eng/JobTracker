// JobTracker Background Service Worker
// Network calls to the API are made HERE (extension origin + host_permissions), not in the content script:
// a content script runs with the job site's origin, so CORS and mixed-content rules would block it.
const DEFAULT_API = "http://localhost:8080/api/v1";

chrome.runtime.onInstalled.addListener(() => {
  console.log("JobTracker 1-Click Extension installed successfully.");
  chrome.storage.local.get(["jobtracker_api"], (res) => {
    if (!res.jobtracker_api) {
      chrome.storage.local.set({ jobtracker_api: DEFAULT_API });
    }
  });
});

async function postJob(apiBase, token, job) {
  return fetch(`${apiBase}/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(job)
  });
}

async function saveJob(job) {
  const stored = await chrome.storage.local.get(["jobtracker_token", "jobtracker_refresh", "jobtracker_api"]);
  const apiBase = stored.jobtracker_api || DEFAULT_API;
  if (!stored.jobtracker_token) return { ok: false, reason: "not_connected" };

  // The API only accepts http(s) links in jobUrl
  if (job && job.jobUrl && !/^https?:\/\//i.test(job.jobUrl)) job.jobUrl = null;

  let res = await postJob(apiBase, stored.jobtracker_token, job);
  if (res.status === 401 && stored.jobtracker_refresh) {
    const rr = await fetch(`${apiBase}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: stored.jobtracker_refresh })
    });
    if (rr.ok) {
      const tokens = await rr.json();
      await chrome.storage.local.set({
        jobtracker_token: tokens.accessToken,
        jobtracker_refresh: tokens.refreshToken
      });
      res = await postJob(apiBase, tokens.accessToken, job);
    } else {
      await chrome.storage.local.remove(["jobtracker_token", "jobtracker_refresh"]);
      return { ok: false, reason: "not_connected" };
    }
  }
  return { ok: res.ok, status: res.status };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Only accept messages from this extension's own content scripts / pages
  if (sender.id !== chrome.runtime.id || !msg || msg.type !== "SAVE_JOB") return;
  saveJob(msg.job)
    .then(sendResponse)
    .catch(() => sendResponse({ ok: false, reason: "network" }));
  return true; // keep the channel open for the async response
});
