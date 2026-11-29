(() => {
  const body = document.body;
  const themeToggle = document.querySelector(".theme-toggle");
  const savedTheme = localStorage.getItem("museum-theme");
  if (savedTheme === "dark") body.classList.add("dark-mode");

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      body.classList.toggle("dark-mode");
      localStorage.setItem("museum-theme", body.classList.contains("dark-mode") ? "dark" : "light");
      themeToggle.innerHTML = body.classList.contains("dark-mode")
        ? "☀ <span>Rejim</span>"
        : "☾ <span>Rejim</span>";
    });
  }

  const dialog = document.querySelector(".qr-dialog");
  if (!dialog) return;
  const image = dialog.querySelector(".qr-dialog-image");
  const title = dialog.querySelector("#qr-title");
  const download = dialog.querySelector(".qr-download");

  document.querySelectorAll(".qr-open").forEach((button) => {
    button.addEventListener("click", () => {
      image.src = button.dataset.qr;
      title.textContent = button.dataset.title + " — QR-kod";
      download.href = button.dataset.qr;
      download.download = `${button.dataset.title || "ko‘rgazma"}-qr.png`;
      dialog.showModal();
    });
  });
  dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
})();
