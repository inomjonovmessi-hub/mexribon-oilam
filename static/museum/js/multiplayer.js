(() => {
  "use strict";

  const game = window.MuseumGame;
  const urls = JSON.parse(document.getElementById("multiplayer-urls").textContent);
  const entryScreen = document.getElementById("entry-screen");
  const entryForm = document.getElementById("entry-form");
  const entryError = document.getElementById("entry-error");
  const playerNameInput = document.getElementById("player-name");
  const entrySubmit = entryForm.querySelector(".entry-submit");
  const onlineCount = document.getElementById("online-count");
  const chatPanel = document.getElementById("chat-panel");
  const chatMessages = document.getElementById("chat-messages");
  const chatForm = document.getElementById("chat-form");
  const chatInput = document.getElementById("chat-input");
  const participantCard = document.getElementById("participant-card");
  const selectedParticipant = document.getElementById("selected-participant");
  const followButton = document.getElementById("follow-button");
  const inviteDialog = document.getElementById("invite-modal");
  const inviteUrl = document.getElementById("invite-url");
  const copyFeedback = document.getElementById("copy-feedback");
  const csrfToken = entryForm.querySelector("[name=csrfmiddlewaretoken]").value;
  const messageIds = new Set();
  let selectedGender = "boy";
  let participantId = null;
  let followedPlayerId = null;
  let polling = false;
  let pollTimer = null;
  let moveTimer = null;

  async function sendJSON(url, payload) {
    const response = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": csrfToken
      },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || `Server xatosi (${response.status}).`);
    }
    return result;
  }

  function appendMessage(message) {
    const id = String(message.id);
    if (messageIds.has(id)) return;
    messageIds.add(id);
    const item = document.createElement("li");
    item.className = "chat-message";
    const author = document.createElement("strong");
    author.textContent = message.name;
    const text = document.createElement("span");
    text.textContent = message.text;
    item.append(author, text);
    chatMessages.appendChild(item);
    while (chatMessages.children.length > 40) {
      const first = chatMessages.firstElementChild;
      messageIds.delete(first.dataset.messageId);
      first.remove();
    }
    item.dataset.messageId = id;
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function selectGender(button) {
    document.querySelectorAll(".penguin-choice").forEach((choice) => {
      const selected = choice === button;
      choice.classList.toggle("is-selected", selected);
      choice.setAttribute("aria-pressed", String(selected));
    });
    selectedGender = button.dataset.gender;
  }
  document.querySelectorAll(".penguin-choice").forEach((button) => {
    button.addEventListener("click", () => selectGender(button));
  });

  entryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = playerNameInput.value.trim();
    if (!name) {
      entryError.textContent = "Ismingizni kiriting.";
      playerNameInput.focus();
      return;
    }
    entryError.textContent = "";
    entrySubmit.disabled = true;
    try {
      const result = await sendJSON(urls.join, { name, gender: selectedGender });
      participantId = result.id;
      game.setPlayerProfile(result.name, selectedGender);
      entryScreen.classList.add("is-hidden");
      startMultiplayer();
    } catch (error) {
      entryError.textContent = error.message;
      console.error("Muzeyga kirib bo‘lmadi:", error);
    } finally {
      entrySubmit.disabled = false;
    }
  });

  async function refreshState() {
    if (polling || !participantId) return;
    polling = true;
    try {
      const response = await fetch(urls.state, {
        credentials: "same-origin",
        headers: { "Accept": "application/json" }
      });
      const state = await response.json();
      if (!response.ok) {
        throw new Error(state.error || `Server xatosi (${response.status}).`);
      }
      participantId = state.participant_id || participantId;
      onlineCount.textContent = `Onlayn: ${state.participants.length}`;
      game.syncRemotePlayers(state.participants, participantId);
      state.messages.forEach((message) => {
        const isNew = !messageIds.has(String(message.id));
        appendMessage(message);
        const age = Date.now() - new Date(message.created_at).getTime();
        if (isNew && age >= 0 && age < 5000) {
          game.setChatBubble(
            String(message.participant_id) === participantId ? "self" : message.participant_id,
            message.text
          );
        }
      });
    } catch (error) {
      onlineCount.textContent = "Onlayn: —";
      console.error("Multiplayer holatini olishda xato:", error);
    } finally {
      polling = false;
    }
  }

  function startMultiplayer() {
    refreshState();
    pollTimer = window.setInterval(refreshState, 1000);
    moveTimer = window.setInterval(() => {
      if (!participantId) return;
      sendJSON(urls.move, game.getState()).catch((error) => {
        console.error("Harakatni yuborishda xato:", error);
      });
    }, 500);
  }

  document.getElementById("chat-toggle").addEventListener("click", () => {
    chatPanel.hidden = !chatPanel.hidden;
    document.getElementById("chat-toggle").setAttribute(
      "aria-expanded",
      String(!chatPanel.hidden)
    );
    if (!chatPanel.hidden) chatInput.focus();
  });
  document.getElementById("chat-close").addEventListener("click", () => {
    chatPanel.hidden = true;
    document.getElementById("chat-toggle").setAttribute("aria-expanded", "false");
  });
  chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    try {
      const message = await sendJSON(urls.chat, { text });
      appendMessage(message);
      game.setChatBubble("self", message.text);
      chatInput.value = "";
    } catch (error) {
      console.error("Chat xabarini yuborishda xato:", error);
      chatInput.setCustomValidity(error.message);
      chatInput.reportValidity();
      chatInput.setCustomValidity("");
    }
  });

  document.querySelectorAll(".reaction-button").forEach((button) => {
    button.addEventListener("click", async () => {
      const reaction = button.dataset.reaction;
      try {
        await sendJSON(urls.reaction, { reaction });
        game.playReaction(reaction);
      } catch (error) {
        console.error("Emotsiyani yuborishda xato:", error);
      }
    });
  });

  window.addEventListener("museum:player-selected", (event) => {
    selectedParticipant.textContent = event.detail.name;
    participantCard.hidden = false;
    followButton.textContent = followedPlayerId === event.detail.id
      ? "Ergashishni to‘xtatish"
      : "Ergashish";
  });
  window.addEventListener("museum:player-deselected", () => {
    participantCard.hidden = true;
  });
  window.addEventListener("museum:follow-stopped", () => {
    followedPlayerId = null;
    followButton.textContent = "Ergashish";
  });
  followButton.addEventListener("click", () => {
    const selectedId = participantCard.dataset.participantId;
    if (!selectedId) return;
    if (followedPlayerId === selectedId) {
      followedPlayerId = null;
    } else {
      followedPlayerId = selectedId;
    }
    game.setFollowTarget(followedPlayerId);
    followButton.textContent = followedPlayerId
      ? "Ergashishni to‘xtatish"
      : "Ergashish";
  });
  window.addEventListener("museum:player-selected", (event) => {
    participantCard.dataset.participantId = event.detail.id;
  });

  document.getElementById("invite-open").addEventListener("click", () => {
    inviteUrl.value = window.location.href;
    inviteDialog.showModal();
  });
  document.getElementById("invite-close").addEventListener("click", () => inviteDialog.close());
  inviteDialog.addEventListener("click", (event) => {
    if (event.target === inviteDialog) inviteDialog.close();
  });
  document.getElementById("copy-invite").addEventListener("click", async () => {
    inviteUrl.select();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(inviteUrl.value);
      } else if (!document.execCommand("copy")) {
        throw new Error("Havolani nusxalash uchun ruxsat berilmadi.");
      }
      copyFeedback.textContent = "Havola nusxalandi.";
    } catch (error) {
      copyFeedback.textContent = error.message || "Nusxalash amalga oshmadi.";
      console.error("Taklif havolasini nusxalashda xato:", error);
    }
  });

  window.addEventListener("pagehide", () => {
    if (pollTimer) window.clearInterval(pollTimer);
    if (moveTimer) window.clearInterval(moveTimer);
  });
})();
