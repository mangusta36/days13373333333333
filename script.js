const OFFER_URL = "https://app.hawktrk.com/click?pid=2&offer_id=22011&sub2=u702310&sub5=s1SUBID1HERE";

const mainOfferCta = document.getElementById("main-offer-cta");

if (mainOfferCta) {
  mainOfferCta.href = OFFER_URL;
}

const faqItems = document.querySelectorAll(".faq-item");

faqItems.forEach((item) => {
  item.addEventListener("toggle", () => {
    if (!item.open) return;

    faqItems.forEach((otherItem) => {
      if (otherItem !== item) otherItem.open = false;
    });
  });
});

// ===============================
// COMMUNITY FEEDBACK
// ===============================

const PENDING_FEEDBACK_KEY = "amazonPromoPendingFeedbackV1";
const APPROVED_FEEDBACK_KEY = "amazonPromoApprovedFeedbackV1";
const MAX_APPROVED_PROFILES = 15;
const MAX_PENDING_SUBMISSIONS = 30;
const MAX_AVATAR_BYTES = 500 * 1024;

const approvedFeedback = [];
let pendingFeedback = [];

const FALLBACK_AVATAR_STYLES = Array.from(
  { length: 15 },
  (_, index) => `avatar-style--${String(index + 1).padStart(2, "0")}`
);

const feedbackForm = document.getElementById("feedback-form");
const feedbackName = document.getElementById("feedback-name");
const feedbackComment = document.getElementById("feedback-comment");
const feedbackAvatar = document.getElementById("feedback-avatar");
const feedbackCounter = document.getElementById("feedback-counter");
const feedbackStatus = document.getElementById("feedback-status");
const feedbackList = document.getElementById("feedback-list");
const feedbackEmpty = document.getElementById("feedback-empty");
const feedbackSubmit = feedbackForm?.querySelector(".feedback-submit");

function isSafeAvatarSource(value) {
  if (!value) return true;
  if (/^data:image\/(?:png|jpeg|webp);base64,/i.test(value)) return true;

  try {
    const avatarUrl = new URL(value, document.baseURI);
    return avatarUrl.origin === window.location.origin && /^https?:$/.test(avatarUrl.protocol);
  } catch {
    return false;
  }
}

function normalizeFeedback(entry, expectedStatus) {
  if (
    typeof entry?.id !== "string" ||
    typeof entry?.name !== "string" ||
    typeof entry?.message !== "string" ||
    typeof entry?.date !== "string" ||
    entry.status !== expectedStatus ||
    entry.name.length < 2 ||
    entry.name.length > 30 ||
    entry.message.length < 10 ||
    entry.message.length > 240 ||
    !isSafeAvatarSource(entry.avatar)
  ) {
    return null;
  }

  return {
    id: entry.id,
    name: entry.name,
    avatar: entry.avatar || "",
    message: entry.message,
    date: entry.date,
    status: expectedStatus,
    verified: entry.verified === true,
    source: typeof entry.source === "string" ? entry.source : "local"
  };
}

function readFeedbackCollection(storageKey, status, limit) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(stored)) return [];

    return stored
      .map((entry) => normalizeFeedback(entry, status))
      .filter(Boolean)
      .slice(0, limit);
  } catch {
    return [];
  }
}

function saveFeedbackCollection(storageKey, entries) {
  localStorage.setItem(storageKey, JSON.stringify(entries));
}

function getInitial(name) {
  if (!name || typeof name !== "string") return "?";
  return name.trim().charAt(0).toUpperCase() || "?";
}

function getAvatarStyle(name = "Visitor") {
  const cleanName = typeof name === "string" && name.trim()
    ? name.trim().toLowerCase()
    : "visitor";
  const styleIndex = [...cleanName].reduce((total, character) => total + character.charCodeAt(0), 0)
    % FALLBACK_AVATAR_STYLES.length;

  return FALLBACK_AVATAR_STYLES[styleIndex];
}

function getFallbackAvatar(name = "Visitor") {
  return {
    initial: getInitial(name),
    styleClass: getAvatarStyle(name)
  };
}

function createAvatarElement(feedback, className = "feedback-avatar") {
  const avatar = document.createElement("div");
  const fallback = getFallbackAvatar(feedback.name);
  avatar.className = `${className} ${fallback.styleClass}`;

  if (feedback.avatar && isSafeAvatarSource(feedback.avatar)) {
    const image = document.createElement("img");
    image.src = feedback.avatar;
    image.alt = `${feedback.name}'s profile picture`;
    image.addEventListener("error", () => {
      avatar.replaceChildren(document.createTextNode(fallback.initial));
      avatar.setAttribute("aria-label", `Fallback avatar for ${feedback.name}`);
    }, { once: true });
    avatar.append(image);
  } else {
    avatar.textContent = fallback.initial;
    avatar.setAttribute("role", "img");
    avatar.setAttribute("aria-label", `Fallback avatar for ${feedback.name}`);
  }

  return avatar;
}

function formatFeedbackDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

function createVerifiedIndicator() {
  const indicator = document.createElement("span");
  indicator.className = "feedback-verified";
  indicator.setAttribute("aria-label", "Verified submission");
  indicator.textContent = "\u2713";
  return indicator;
}

function createFeedbackCard(feedback) {
  const card = document.createElement("article");
  const avatar = createAvatarElement(feedback);
  const body = document.createElement("div");
  const header = document.createElement("div");
  const name = document.createElement("strong");
  const message = document.createElement("p");
  const date = document.createElement("time");

  card.className = "feedback-card";
  body.className = "feedback-card__body";
  header.className = "feedback-card__header";
  name.textContent = feedback.name;
  message.textContent = feedback.message;
  date.dateTime = feedback.date;
  date.textContent = formatFeedbackDate(feedback.date);

  header.append(name);
  if (feedback.verified) header.append(createVerifiedIndicator());
  body.append(header, message, date);
  card.append(avatar, body);
  return card;
}

function renderApprovedFeedback() {
  feedbackList?.querySelectorAll(".feedback-card").forEach((card) => card.remove());

  if (!approvedFeedback.length) {
    if (feedbackEmpty) feedbackEmpty.hidden = false;
    return;
  }

  if (feedbackEmpty) feedbackEmpty.hidden = true;
  approvedFeedback.forEach((feedback) => feedbackList?.append(createFeedbackCard(feedback)));
}

function containsSensitiveContact(value) {
  const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
  const phonePattern = /(?:\+?\d[\d\s().-]{7,}\d)/;
  return emailPattern.test(value) || phonePattern.test(value);
}

function createFeedbackId() {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  return `feedback-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function processProfilePhoto(file) {
  if (!file) return Promise.resolve("");
  if (!/^image\/(?:png|jpeg|webp)$/i.test(file.type)) {
    return Promise.reject(new Error("Choose a JPG, PNG, or WebP image."));
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return Promise.reject(new Error("Profile photos must be 500 KB or smaller."));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener("error", () => reject(new Error("The profile photo could not be read.")));
    reader.addEventListener("load", () => {
      const image = new Image();

      image.addEventListener("error", () => reject(new Error("The selected file is not a valid image.")));
      image.addEventListener("load", () => {
        const canvas = document.createElement("canvas");
        const size = 160;
        const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;

        canvas.width = size;
        canvas.height = size;
        canvas.getContext("2d").drawImage(
          image,
          (size - width) / 2,
          (size - height) / 2,
          width,
          height
        );
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      }, { once: true });
      image.src = String(reader.result);
    }, { once: true });
    reader.readAsDataURL(file);
  });
}

async function submitFeedback() {
  if (!feedbackForm || !feedbackName || !feedbackComment || !feedbackStatus) return false;

  feedbackStatus.className = "form-status";
  if (!feedbackForm.checkValidity()) {
    feedbackStatus.textContent = "Please complete the required fields within the character limits.";
    feedbackStatus.classList.add("form-status--error");
    feedbackForm.reportValidity();
    return false;
  }

  const name = feedbackName.value.trim();
  const message = feedbackComment.value.trim();

  if (containsSensitiveContact(name) || containsSensitiveContact(message)) {
    feedbackStatus.textContent = "Please remove email addresses or phone numbers before submitting.";
    feedbackStatus.classList.add("form-status--error");
    return false;
  }

  if (feedbackSubmit) feedbackSubmit.disabled = true;
  feedbackStatus.textContent = "Preparing your submission...";

  try {
    const avatar = await processProfilePhoto(feedbackAvatar?.files?.[0]);
    const submission = {
      id: createFeedbackId(),
      name,
      avatar,
      message,
      date: new Date().toISOString(),
      status: "pending",
      verified: false,
      source: "local"
    };

    pendingFeedback.unshift(submission);
    pendingFeedback = pendingFeedback.slice(0, MAX_PENDING_SUBMISSIONS);
    saveFeedbackCollection(PENDING_FEEDBACK_KEY, pendingFeedback);
    feedbackForm.reset();
    if (feedbackCounter) feedbackCounter.textContent = "0 / 240";
    feedbackStatus.textContent = "Feedback submitted for review. It is not publicly visible.";
    feedbackStatus.classList.add("form-status--success");
    return true;
  } catch (error) {
    feedbackStatus.textContent = error instanceof Error
      ? error.message
      : "The submission could not be saved locally.";
    feedbackStatus.classList.add("form-status--error");
    return false;
  } finally {
    if (feedbackSubmit) feedbackSubmit.disabled = false;
  }
}

if (feedbackComment && feedbackCounter) {
  feedbackComment.addEventListener("input", () => {
    feedbackCounter.textContent = `${feedbackComment.value.length} / 240`;
  });
}

if (feedbackForm) {
  feedbackForm.addEventListener("submit", (event) => {
    event.preventDefault();
    submitFeedback();
  });
}

pendingFeedback = readFeedbackCollection(
  PENDING_FEEDBACK_KEY,
  "pending",
  MAX_PENDING_SUBMISSIONS
);
approvedFeedback.push(...readFeedbackCollection(
  APPROVED_FEEDBACK_KEY,
  "approved",
  MAX_APPROVED_PROFILES
));
renderApprovedFeedback();

// Development only: approve a real local submission by ID from the browser console.
// Example: approvePendingFeedback("submission-id"). Replace this with authenticated
// server-side moderation before production publishing.
function approvePendingFeedback(id) {
  const pendingIndex = pendingFeedback.findIndex((entry) => entry.id === id);
  if (pendingIndex < 0 || approvedFeedback.length >= MAX_APPROVED_PROFILES) return false;

  const [submission] = pendingFeedback.splice(pendingIndex, 1);
  const approvedSubmission = {
    ...submission,
    status: "approved",
    verified: false
  };

  approvedFeedback.unshift(approvedSubmission);

  try {
    saveFeedbackCollection(PENDING_FEEDBACK_KEY, pendingFeedback);
    saveFeedbackCollection(APPROVED_FEEDBACK_KEY, approvedFeedback);
    renderApprovedFeedback();
    return true;
  } catch {
    approvedFeedback.shift();
    pendingFeedback.splice(pendingIndex, 0, submission);
    return false;
  }
}

window.approvePendingFeedback = approvePendingFeedback;
window.listPendingFeedback = () => pendingFeedback.map(({ id, name, date }) => ({ id, name, date }));

// ===============================
// FEEDBACK AND INFORMATION TOASTS
// ===============================

const infoToast = document.getElementById("info-toast");
const infoToastAvatar = document.getElementById("info-toast-avatar");
const infoToastName = document.getElementById("info-toast-name");
const infoToastMessage = document.getElementById("info-toast-message");
const infoToastMeta = document.getElementById("info-toast-meta");
const infoToastVerified = document.getElementById("info-toast-verified");
let toastDismissTimer;
let approvedMessageIndex = 0;

function offerCtaIsNearToast() {
  if (!mainOfferCta) return false;
  const ctaBounds = mainOfferCta.getBoundingClientRect();
  return ctaBounds.bottom > window.innerHeight - 180 && ctaBounds.top < window.innerHeight;
}

function hideToast(immediately = false) {
  if (!infoToast || infoToast.hidden) return;
  infoToast.classList.remove("info-toast--visible");

  if (immediately) {
    infoToast.hidden = true;
    return;
  }

  window.setTimeout(() => {
    infoToast.hidden = true;
  }, 220);
}

function setToastAvatar(feedback) {
  if (!infoToastAvatar) return;

  const fallback = getFallbackAvatar(feedback.name);
  const avatarElement = infoToastAvatar;
  avatarElement.className = `info-toast__avatar feedback-avatar ${fallback.styleClass}`;
  avatarElement.textContent = getInitial(feedback.name);

  if (feedback.avatar && isSafeAvatarSource(feedback.avatar)) {
    const image = document.createElement("img");
    image.src = feedback.avatar;
    image.alt = "";
    image.addEventListener("error", () => {
      avatarElement.textContent = getInitial(feedback.name);
    }, { once: true });
    avatarElement.replaceChildren(image);
  }
}

function showToast({ feedback = null, message, name, meta, verified = false }) {
  if (
    !infoToast ||
    !infoToastMessage ||
    !infoToastName ||
    !infoToastMeta ||
    !infoToastVerified ||
    !feedback ||
    document.hidden ||
    offerCtaIsNearToast()
  ) {
    return false;
  }

  window.clearTimeout(toastDismissTimer);
  setToastAvatar(feedback);
  infoToastName.textContent = name;
  infoToastMessage.textContent = message;
  infoToastMeta.textContent = meta;
  infoToastVerified.hidden = !verified;
  infoToast.hidden = false;
  requestAnimationFrame(() => infoToast.classList.add("info-toast--visible"));

  toastDismissTimer = window.setTimeout(() => hideToast(), 4500);
  return true;
}

function showFeedbackToast(feedback) {
  if (!feedback || feedback.status !== "approved") return false;

  return showToast({
    feedback,
    message: feedback.message,
    name: feedback.name,
    meta: "Visitor feedback",
    verified: feedback.verified === true
  });
}

function showNextToast() {
  if (!approvedFeedback.length) return false;

  const wasShown = showFeedbackToast(approvedFeedback[approvedMessageIndex]);
  approvedMessageIndex = (approvedMessageIndex + 1) % approvedFeedback.length;
  return wasShown;
}

window.addEventListener("scroll", () => {
  if (offerCtaIsNearToast()) hideToast(true);
}, { passive: true });

window.setTimeout(() => {
  showNextToast();
  window.setInterval(showNextToast, 10000);
}, 10000);

function showVerifiedFeedback(feedback) {
  const candidate = normalizeFeedback({
    ...feedback,
    id: feedback?.id || createFeedbackId(),
    date: feedback?.date || new Date().toISOString(),
    status: "approved",
    source: feedback?.source
  }, "approved");

  if (
    !candidate ||
    candidate.verified !== true ||
    candidate.source !== "trusted-api" ||
    approvedFeedback.length >= MAX_APPROVED_PROFILES
  ) {
    return false;
  }

  approvedFeedback.unshift(candidate);
  try {
    saveFeedbackCollection(APPROVED_FEEDBACK_KEY, approvedFeedback);
    renderApprovedFeedback();
    showFeedbackToast(candidate);
    return true;
  } catch {
    approvedFeedback.shift();
    return false;
  }
}

window.showVerifiedFeedback = showVerifiedFeedback;
