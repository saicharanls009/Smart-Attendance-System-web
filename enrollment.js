(() => {
  const sessions = new Map();
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  window.startEnrollment = async id => {
    const video = document.getElementById(`enrollVideo${id}`);
    const status = document.getElementById(`enrollStatus${id}`);
    const button = document.getElementById(`capture${id}`);
    try {
      stopEnrollment(id);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
      });
      sessions.set(id, stream);
      video.srcObject = stream;
      await video.play();
      button.disabled = false;
      status.textContent = "Camera ready. Center one face, then start automatic capture.";
    } catch (error) {
      status.textContent = "Camera unavailable. Allow browser camera permission and use HTTPS.";
    }
  };
  window.stopEnrollment = id => {
    const stream = sessions.get(id);
    if (stream) stream.getTracks().forEach(track => track.stop());
    sessions.delete(id);
    const video = document.getElementById(`enrollVideo${id}`);
    if (video) video.srcObject = null;
    const button = document.getElementById(`capture${id}`);
    if (button) button.disabled = true;
  };
  window.captureEnrollment = async id => {
    const video = document.getElementById(`enrollVideo${id}`);
    const canvas = document.getElementById(`enrollCanvas${id}`);
    const status = document.getElementById(`enrollStatus${id}`);
    const button = document.getElementById(`capture${id}`);
    if (!sessions.has(id) || video.readyState < 2) return;
    button.disabled = true;
    let saved = 0, attempts = 0;
    status.textContent = "Scanning face and collecting samples…";
    try {
      while (saved < 8 && attempts < 24 && sessions.has(id)) {
        attempts++;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d").drawImage(video, 0, 0);
        const response = await fetch(`/faces/${id}/capture`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: canvas.toDataURL("image/jpeg", .82) })
        });
        const result = await response.json();
        if (result.ok) {
          saved++;
          status.textContent = `${saved}/8 samples captured`;
        } else if (response.status !== 422) {
          throw new Error(result.error || "Capture failed.");
        } else {
          status.textContent = result.error;
        }
        await sleep(550);
      }
      status.textContent = saved
        ? `${saved} face samples saved. ${saved < 8 ? "You can capture more in better lighting." : "Ready to train the model."}`
        : "No samples saved. Improve lighting and face the camera directly.";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = !sessions.has(id);
    }
  };
  window.addEventListener("beforeunload", () => {
    sessions.forEach(stream => stream.getTracks().forEach(track => track.stop()));
  });
})();