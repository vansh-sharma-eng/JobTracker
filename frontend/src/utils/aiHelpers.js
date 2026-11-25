import toast from "react-hot-toast";

export const copyToClipboard = (text, label = "Text") => {
  navigator.clipboard.writeText(text);
  toast.success(`${label} copied to clipboard!`);
};

export const downloadTextFile = (content, filename) => {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Downloaded ${filename}`);
};

/** Tells the user whether the result came from the real LLM or the built-in fallback. */
export const notifyAiSource = (res, successMsg) => {
  if (res?.generatedBy === "RULE_BASED") {
    toast(
      "Built-in rule-based fallback was used (no AI key configured or the AI call failed). Set AI_API_KEY on the server for real AI results.",
      { icon: "⚠️", duration: 7000 }
    );
  } else {
    toast.success(successMsg);
  }
};
