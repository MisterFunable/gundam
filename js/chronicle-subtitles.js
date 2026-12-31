// The remote player is cross-origin. Keep the reader independent so it
// also works with playback in a different tab, or with no video loaded.
(function () {
  "use strict";
  var readers = document.querySelectorAll(".subtitle-reader");
  readers.forEach(function (reader) {
    var get = function (sel) { return reader.querySelector(sel); };
    var lines = get(".reader-lines");
    var current = get(".reader-cue");
    var lang = get("[data-language]");
    var ruby = get("[data-readings]");
    var range = get("input[type=range]");
    var time = get("output");
    var play = get("[data-play]");
    var load = get("[data-embed]");
    var max = Number(range.max);
    var position = 0, origin = 0, timer = null, active = null;
    var cues = Array.from(lines.children, function (row) {
      var button = document.createElement("button");
      var stamp = row.querySelector("time");
      button.type = "button";
      button.setAttribute("aria-label", "Set caption time to " + stamp.textContent);
      stamp.replaceWith(button);
      button.append(stamp);
      var start = Number(row.dataset.start);
      button.addEventListener("click", function () { seek(start); });
      return { row: row, start: start, end: Number(row.dataset.end) };
    });

    function language() {
      reader.dataset.language = lang.value;
      ruby.disabled = lang.value === "en";
      reader.classList.toggle("no-readings", !ruby.checked);
    }
    lang.addEventListener("change", language);
    ruby.addEventListener("change", language);
    language();

    function pause() {
      window.clearInterval(timer);
      timer = null;
      play.textContent = position >= max ? "Replay captions" : "Start captions";
    }

    function render(seconds) {
      position = Math.max(0, Math.min(max, seconds));
      if (position >= max) pause();
      range.value = position;
      var stamp = Math.floor(position / 60) + ":" + String(Math.floor(position % 60)).padStart(2, "0");
      if (time.textContent !== stamp) {
        time.textContent = stamp;
        range.setAttribute("aria-valuetext", stamp);
      }
      var cue = cues.find(function (c) { return position >= c.start && position < c.end; });
      if (cue === active) return;
      if (active) active.row.removeAttribute("aria-current");
      current.replaceChildren();
      active = cue;
      if (!cue) return;
      cue.row.setAttribute("aria-current", "true");
      current.append(cue.row.querySelector("div").cloneNode(true));
      var offset = cue.row.offsetTop - lines.scrollTop;
      if (offset < 0 || offset + cue.row.offsetHeight > lines.clientHeight) {
        lines.scrollTop = cue.row.offsetTop - lines.clientHeight / 3;
      }
    }

    function seek(seconds) {
      render(seconds);
      origin = performance.now() - position * 1000;
    }
    play.addEventListener("click", function () {
      if (timer !== null) return pause();
      seek(position >= max ? 0 : position);
      play.textContent = "Pause captions";
      timer = window.setInterval(function () { render((performance.now() - origin) / 1000); }, 80);
    });
    range.addEventListener("input", function () { seek(Number(range.value)); });
    reader.querySelectorAll("[data-shift]").forEach(function (button) {
      button.addEventListener("click", function () { seek(position + Number(button.dataset.shift)); });
    });
    load.addEventListener("click", function () {
      var frame = document.createElement("iframe");
      frame.src = load.dataset.embed;
      frame.title = get("h2").textContent.replace("subtitles", "on Tencent Video");
      frame.allowFullscreen = true;
      load.replaceWith(frame);
      frame.focus();
    });
    function close() {
      pause();
      var frame = get("iframe");
      if (frame) frame.replaceWith(load);
      seek(0);
      lines.scrollTop = 0;
    }
    window.addEventListener("hashchange", function () {
      if (!reader.matches(":target")) close();
    });
    window.addEventListener("pagehide", close);
    seek(0);
  });
})();
