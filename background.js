// Finds the current GraphQL queryId for an operation by scanning X's JS bundles.
const cache = {};

chrome.runtime.onMessage.addListener(({ operation, scripts }, _sender, sendResponse) => {
  (async () => {
    const re = new RegExp(`queryId:"([\\w-]+)",operationName:"${operation}"`);
    for (const src of cache[operation] ? [] : scripts) {
      const m = (await fetch(src).then((r) => r.text()).catch(() => "")).match(re);
      if (m) cache[operation] = m[1];
      if (m) break;
    }
    sendResponse(cache[operation]);
  })();
  return true; // async response
});
