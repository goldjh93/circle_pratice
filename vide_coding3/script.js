const chatWindow = document.querySelector("#chatWindow");
const chatForm = document.querySelector("#chatForm");
const messageInput = document.querySelector("#messageInput");
const sendButton = document.querySelector("#sendButton");
const statusLabel = document.querySelector("#status");

const messages = [
  {
    role: "assistant",
    content: "안녕하세요. 무엇을 도와드릴까요?",
  },
];

function setStatus(text, isError = false) {
  statusLabel.textContent = text;
  statusLabel.classList.toggle("error", isError);
}

function scrollToBottom() {
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function createMessageElement(role, content, options = {}) {
  const article = document.createElement("article");
  article.className = `message ${role}`;

  if (options.pending) {
    article.classList.add("pending");
  }

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "assistant" ? "G" : "U";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = content;

  article.append(avatar, bubble);
  return article;
}

function addMessage(role, content, options) {
  const messageElement = createMessageElement(role, content, options);
  chatWindow.append(messageElement);
  scrollToBottom();
  return messageElement;
}

function autoResizeTextarea() {
  messageInput.style.height = "auto";
  messageInput.style.height = `${messageInput.scrollHeight}px`;
}

async function sendMessage(content) {
  messages.push({ role: "user", content });
  addMessage("user", content);

  const pendingMessage = addMessage("assistant", "답변 생성 중...", {
    pending: true,
  });

  sendButton.disabled = true;
  messageInput.disabled = true;
  setStatus("응답 대기");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "요청에 실패했습니다.");
    }

    messages.push({ role: "assistant", content: data.reply });
    pendingMessage.classList.remove("pending");
    pendingMessage.querySelector(".bubble").textContent = data.reply;
    setStatus("대기 중");
  } catch (error) {
    pendingMessage.classList.remove("pending");
    pendingMessage.querySelector(".bubble").textContent = error.message;
    setStatus("오류", true);
  } finally {
    sendButton.disabled = false;
    messageInput.disabled = false;
    messageInput.focus();
    scrollToBottom();
  }
}

messageInput.addEventListener("input", autoResizeTextarea);

messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const content = messageInput.value.trim();
  if (!content) return;

  messageInput.value = "";
  autoResizeTextarea();
  sendMessage(content);
});
