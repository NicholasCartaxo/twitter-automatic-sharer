const input = document.getElementById("username");

chrome.storage.sync.get({ username: "" }).then((s) => (input.value = s.username));

document.getElementById("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  // userId is cleared so it is re-resolved for the new username.
  await chrome.storage.sync.set({ username: input.value.trim().replace(/^@/, ""), userId: "" });
  const status = document.getElementById("status");
  status.textContent = "Saved";
  setTimeout(() => (status.textContent = ""), 1500);
});
