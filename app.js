(() => {
  const cfg = window.PROCTOR_CONFIG || {};
  const state = {
    stream: null,
    timer: null,
    active: false,
    count: 0,
    uploading: false,
    studentId: "",
    startedAt: null,
    examOpened: false,
    finished: false
  };

  const $ = id => document.getElementById(id);
  const video = $("video");
  const status = $("status");
  const startBtn = $("startBtn");
  const examBtn = $("examBtn");
  const finishBtn = $("finishBtn");
  const finishNotice = $("finishNotice");
  const studentId = $("studentId");
  const countEl = $("count");
  const lastTimeEl = $("lastTime");
  const uploadStatusEl = $("uploadStatus");
  const thumb = $("thumb");
  const latest = $("latest");
  const captureInfo = $("captureInfo");
  const lookupStudentId = $("lookupStudentId");
  const viewCapturesBtn = $("viewCapturesBtn");
  const galleryStatus = $("galleryStatus");
  const gallery = $("gallery");

  $("device").textContent =
    /Android/i.test(navigator.userAgent) ? "Android / Mobile" :
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "iPhone / iPad" :
    "PC / Desktop";

  function setStatus(message, type="") {
    status.textContent = message;
    status.className = "status " + type;
  }

  function validCloudinaryConfig() {
    return cfg.cloudName &&
      cfg.uploadPreset &&
      !cfg.cloudName.startsWith("YOUR_") &&
      !cfg.uploadPreset.startsWith("YOUR_");
  }

  function randomDelay() {
    return cfg.minCaptureMs + Math.floor(Math.random() * (cfg.maxCaptureMs - cfg.minCaptureMs + 1));
  }

  function safeFolderName(value) {
    return (value || "unknown-student")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .slice(0, 60) || "unknown-student";
  }

  function studentTag(value) {
    return `student_${safeFolderName(value)}`;
  }

  function scheduleCapture() {
    if (!state.active) return;
    clearTimeout(state.timer);
    state.timer = setTimeout(async () => {
      await captureAndUpload();
      scheduleCapture();
    }, randomDelay());
  }

  function canvasBlob() {
    return new Promise(resolve => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(resolve, "image/jpeg", 0.72);
    });
  }

  async function uploadToCloudinary(blob, sequence) {
    const form = new FormData();
    form.append("file", blob, `capture-${sequence}.jpg`);
    form.append("upload_preset", cfg.uploadPreset);
    form.append("folder", `wayground-proctor/${safeFolderName(state.studentId)}`);
    form.append("tags", `${studentTag(state.studentId)},${cfg.examTag || "exam_cybersecurity_mysql"}`);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
      { method: "POST", body: form }
    );

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Cloudinary upload failed (${response.status}): ${text}`);
    }

    return response.json();
  }

  async function captureAndUpload() {
    if (!state.active || !state.stream || state.uploading) return;

    state.uploading = true;
    uploadStatusEl.textContent = "Uploading…";

    try {
      const blob = await canvasBlob();
      if (!blob) throw new Error("Could not create image.");

      const sequence = state.count + 1;
      const result = await uploadToCloudinary(blob, sequence);

      state.count = sequence;
      const now = new Date();
      countEl.textContent = state.count;
      lastTimeEl.textContent = now.toLocaleTimeString();
      uploadStatusEl.textContent = "Uploaded";
      thumb.src = result.secure_url;
      captureInfo.textContent = `${now.toLocaleString()} • Capture #${sequence}`;
      latest.classList.remove("hidden");

      console.log("[Wayground Proctor] Uploaded:", result.secure_url);
    } catch (error) {
      console.error(error);
      uploadStatusEl.textContent = "Failed";
      setStatus("⚠ Capture could not be uploaded. Monitoring will continue and retry on the next scheduled capture.", "warn");
    } finally {
      state.uploading = false;
    }
  }

  function renderGallery(resources) {
    gallery.innerHTML = "";

    if (!resources.length) {
      galleryStatus.textContent = "No captures found for that Student ID.";
      galleryStatus.className = "status warn";
      return;
    }

    galleryStatus.textContent = `${resources.length} capture${resources.length === 1 ? "" : "s"} found.`;
    galleryStatus.className = "status ok";

    resources.forEach((item, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "capture-card";
      card.innerHTML = `
        <img src="${item.secure_url}" alt="Exam capture ${index + 1}" loading="lazy">
        <span>Capture ${resources.length - index}</span>
        <small>${new Date(item.created_at).toLocaleString()}</small>
      `;
      card.addEventListener("click", () => window.open(item.secure_url, "_blank", "noopener,noreferrer"));
      gallery.appendChild(card);
    });
  }

  async function loadCaptures() {
    const sid = lookupStudentId.value.trim();
    if (!sid) {
      galleryStatus.textContent = "Enter a Student ID / Name first.";
      galleryStatus.className = "status warn";
      lookupStudentId.focus();
      return;
    }

    viewCapturesBtn.disabled = true;
    viewCapturesBtn.textContent = "Loading…";
    galleryStatus.textContent = "Searching captures…";
    galleryStatus.className = "status";
    gallery.innerHTML = "";

    try {
      const response = await fetch(`/.netlify/functions/get-captures?studentId=${encodeURIComponent(sid)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load captures.");
      renderGallery(data.resources || []);
    } catch (error) {
      console.error(error);
      galleryStatus.textContent = error.message || "Could not load captures.";
      galleryStatus.className = "status error";
    } finally {
      viewCapturesBtn.disabled = false;
      viewCapturesBtn.textContent = "View My Captures";
    }
  }

  startBtn.addEventListener("click", async () => {
    if (!validCloudinaryConfig()) {
      setStatus("Cloudinary is not configured yet. Edit config.js with your Cloud Name and unsigned Upload Preset.", "error");
      return;
    }

    const sid = studentId.value.trim();
    if (!sid) {
      setStatus("Enter your Student ID / Name first.", "warn");
      studentId.focus();
      return;
    }

    try {
      setStatus("Requesting camera permission…");

      state.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false
      });

      video.srcObject = state.stream;
      state.studentId = sid;
      state.startedAt = new Date().toISOString();
      state.active = true;

      lookupStudentId.value = sid;
      $("cameraDot").classList.remove("hidden");
      $("stats").classList.remove("hidden");
      startBtn.disabled = true;
      studentId.disabled = true;
      startBtn.textContent = "Camera Monitoring Active";
      examBtn.disabled = false;
      finishBtn.classList.add("hidden");
      finishBtn.disabled = true;
      finishNotice.classList.add("hidden");

      setStatus("● Monitoring active. Taking initial capture…", "ok");
      await captureAndUpload();
      scheduleCapture();

      setStatus("● Monitoring active. Random captures are enabled.", "ok");
    } catch (error) {
      console.error(error);
      setStatus("Camera permission was not granted. Please allow camera access and try again.", "error");
    }
  });

  examBtn.addEventListener("click", () => {
    if (!state.active) return;

    const popup = window.open(cfg.waygroundUrl, "wayground_exam", "width=1200,height=850");

    if (!popup) {
      setStatus("Popup was blocked. Allow popups for this site, then click Open Wayground Exam again.", "warn");
      return;
    }

    state.examOpened = true;
    finishBtn.classList.remove("hidden");
    finishBtn.disabled = false;
    finishNotice.classList.remove("hidden");

    setStatus("● Monitoring active. Wayground opened separately. Keep this monitoring page open until you finish the exam.", "ok");
  });

  finishBtn.addEventListener("click", async () => {
    if (!state.active || state.finished) return;

    const confirmed = window.confirm(
      "Are you sure you have finished your Wayground assessment?\n\n" +
      "This will stop webcam monitoring and end your monitoring session."
    );

    if (!confirmed) return;

    finishBtn.disabled = true;
    finishBtn.textContent = "Finishing Exam…";
    setStatus("Finalizing monitoring session…", "ok");

    try {
      if (!state.uploading) {
        await captureAndUpload();
      }

      state.active = false;
      state.finished = true;
      clearTimeout(state.timer);
      state.timer = null;

      if (state.stream) {
        state.stream.getTracks().forEach(track => track.stop());
        state.stream = null;
      }

      video.srcObject = null;
      $("cameraDot").classList.add("hidden");
      examBtn.disabled = true;
      startBtn.disabled = true;
      finishBtn.textContent = "✓ Examination Monitoring Completed";
      finishBtn.classList.remove("hidden");
      finishBtn.disabled = true;
      studentId.disabled = true;
      finishNotice.classList.add("hidden");

      setStatus(
        "✓ Examination monitoring completed. " + state.count +
        " capture" + (state.count === 1 ? "" : "s") + " recorded.",
        "ok"
      );
    } catch (error) {
      console.error(error);
      finishBtn.disabled = false;
      finishBtn.textContent = "Finish Exam & Stop Monitoring";
      setStatus("⚠ The monitoring session could not be finalized. Please try again.", "warn");
    }
  });

  viewCapturesBtn.addEventListener("click", loadCaptures);
  lookupStudentId.addEventListener("keydown", event => {
    if (event.key === "Enter") loadCaptures();
  });

  document.addEventListener("visibilitychange", () => {
    if (!state.active || state.finished) return;
    if (document.hidden) {
      setStatus("⚠ Monitoring page is hidden/backgrounded. Your browser may pause background activity. Return here if needed.", "warn");
    } else {
      setStatus("● Monitoring active.", "ok");
    }
  });

  window.addEventListener("beforeunload", () => {
    clearTimeout(state.timer);
    state.stream?.getTracks().forEach(track => track.stop());
  });
})();
