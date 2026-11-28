const BEARER =
  "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";
const ICON =
  '<svg viewBox="0 0 24 24"><path d="M1.998 5.5c0-1.381 1.119-2.5 2.5-2.5h15c1.381 0 2.5 1.119 2.5 2.5v13c0 1.381-1.119 2.5-2.5 2.5h-15c-1.381 0-2.5-1.119-2.5-2.5v-13zm2.5-.5c-.276 0-.5.224-.5.5v2.764l8 3.638 8-3.636V5.5c0-.276-.224-.5-.5-.5h-15zm15.5 5.463l-8 3.636-8-3.638V18.5c0 .276.224.5.5.5h15c.276 0 .5-.224.5-.5v-8.037z"/></svg>';
const FEATURES = {
  hidden_profile_subscriptions_enabled: true,
  responsive_web_graphql_exclude_directive_enabled: true,
  verified_phone_label_enabled: false,
  subscriptions_verification_info_is_identity_verified_enabled: true,
  subscriptions_verification_info_verified_since_enabled: true,
  highlights_tweets_tab_ui_enabled: true,
  responsive_web_twitter_article_notes_tab_enabled: true,
  creator_subscriptions_tweet_preview_api_enabled: true,
  responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
  responsive_web_graphql_timeline_navigation_enabled: true,
};

const cookie = (name) =>
  decodeURIComponent((document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`)) || [])[1] || "");

const headers = () => ({
  authorization: "Bearer " + BEARER,
  "x-csrf-token": cookie("ct0"),
  "x-twitter-auth-type": "OAuth2Session",
  "x-twitter-active-user": "yes",
  "content-type": "application/json",
});

const toast = (msg, isErr) => {
  const el = Object.assign(document.createElement("div"), {
    className: "t2dm-toast" + (isErr ? " t2dm-toast-err" : ""),
    textContent: msg,
  });
  document.body.append(el);
  setTimeout(() => el.remove(), 3000);
};

async function sendDM(tweetUrl) {
  const me = cookie("twid").match(/u=(\d+)/)?.[1];
  if (!me) throw new Error("You are not logged in to X");

  let { username, userId } = await chrome.storage.sync.get({ username: "", userId: "" });

  if (username && !userId) {
    const scripts = [...document.querySelectorAll('script[src*="abs.twimg.com"]')].map((s) => s.src);
    const queryId = await chrome.runtime.sendMessage({ operation: "UserByScreenName", scripts });
    if (!queryId) throw new Error("Could not find the user lookup query");

    const variables = { screen_name: username, withSafetyModeUserFields: true };
    const res = await fetch(
      `https://x.com/i/api/graphql/${queryId}/UserByScreenName` +
        `?variables=${encodeURIComponent(JSON.stringify(variables))}` +
        `&features=${encodeURIComponent(JSON.stringify(FEATURES))}`,
      { headers: headers() }
    );
    userId = res.ok && (await res.json()).data?.user?.result?.rest_id;
    if (!userId) throw new Error(`Could not find @${username} (HTTP ${res.status})`);
    chrome.storage.sync.set({ userId });
  }
  userId ||= me;

  const res = await fetch("https://x.com/i/api/1.1/dm/new2.json", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      conversation_id: (BigInt(me) < BigInt(userId) ? [me, userId] : [userId, me]).join("-"),
      recipient_ids: false,
      request_id: crypto.randomUUID(),
      text: tweetUrl,
      cards_platform: "Web-12",
      include_cards: 1,
      include_quote_count: true,
      dm_users: false,
    }),
  });
  if (!res.ok) throw new Error(`DM failed (HTTP ${res.status})`);
}

const addButtons = () =>
  document.querySelectorAll('article[data-testid="tweet"]').forEach((article) => {
    const bar = [...article.querySelectorAll('div[role="group"]')].find((g) =>
      g.querySelector('[data-testid="reply"]')
    );
    if (!bar || article.querySelector(".t2dm-btn")) return;

    const btn = Object.assign(document.createElement("button"), {
      className: "t2dm-btn",
      title: "Send to DM",
      innerHTML: ICON,
    });
    btn.addEventListener("click", async (e) => {
      e.stopPropagation(); // don't open the tweet
      try {
        await sendDM(article.querySelector("time").closest("a").href);
        toast("Sent to DM");
      } catch (err) {
        toast(err.message, true);
      }
    });
    bar.append(btn);
  });

new MutationObserver(addButtons).observe(document.body, { childList: true, subtree: true });
addButtons();
