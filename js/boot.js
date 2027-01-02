// Runs before the page draws. A file of its own because the content policy
// blocks inline scripts.
(function () {
  var html = document.documentElement;
  try {
    if (localStorage.getItem("mechenable-theme") === "light") html.dataset.theme = "light";
  } catch (e) { /* The default palette works without storage. */ }
  html.className += " js";
  if (html.getAttribute("data-page") !== "home") return;

  // Old links: /#manuals, /#alternatives and /?series=... now have pages of their own.
  var hash = location.hash.slice(1);
  var page = {
    manuals: "metal-build/", "metal-build": "metal-build/",
    alternatives: "mb-alternatives/", "mb-alternatives": "mb-alternatives/"
  }[hash];
  if (!hash && /[?&](series|type|manual|sort|q)=/.test(location.search)) page = "metal-build/";
  if (page) location.replace(page + location.search);
})();
