(function () {
  "use strict";
  // Tencent's iframe API reports the media clock in seconds. Never extrapolate
  // from wall time here: a pause, buffering or a rate change needs no correction.
  function connect(frame, render, status) {
    var origin = "https://v.qq.com";
    var ready = false, started = false, ad = false, pending = null, seq = 0;
    var timeout = window.setTimeout(unavailable, 15000);
    function unavailable() {
      status.textContent = "Sync unavailable. Try captions only.";
    }
    function send(type, action, value) {
      frame.contentWindow.postMessage({ type: type, action: action, value: value || [], seq: ++seq }, origin);
    }
    function receive(event) {
      if (event.origin !== origin || event.source !== frame.contentWindow) return;
      var msg = event.data;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "ready") {
        window.clearTimeout(timeout);
        ready = true;
        started = false;
        status.textContent = "Press play to sync subtitles.";
        ["timeupdate", "playStateChange", "adStart", "adEnd", "error"].forEach(function (name) {
          send("listen", name);
        });
        return;
      }
      if (!ready) return;
      if (msg.type === "listen") {
        if (msg.action === "error") return unavailable();
        if (msg.action === "adStart" || msg.action === "adEnd") {
          ad = msg.action === "adStart";
          if (ad) {
            render(0);
            status.textContent = "Waiting for the video…";
          }
          return;
        }
        if (msg.action === "playStateChange") {
          if (started && !ad) send("send", "getCurrentTime");
          return;
        }
        if (msg.action !== "timeupdate") return;
      } else if (msg.type !== "send" || msg.action !== "getCurrentTime") return;
      var seconds = msg.type === "listen" ? msg.args?.[0]?.currentTime : msg.value;
      if (ad || !Number.isFinite(seconds) || seconds < 0) return;
      started = true;
      if (pending !== null) {
        send("send", "seekTo", [pending]);
        pending = null;
        return;
      }
      if (status.textContent !== "Synced to video") status.textContent = "Synced to video";
      render(seconds);
    }
    window.addEventListener("message", receive);
    return {
      seek: function (seconds) {
        if (started && !ad) return send("send", "seekTo", [seconds]);
        pending = seconds;
        render(seconds);
        status.textContent = "Press play to jump to this line.";
      },
      stop: function () {
        window.clearTimeout(timeout);
        window.removeEventListener("message", receive);
      }
    };
  }

  function setupReader(reader) {
    var get = function (sel) { return reader.querySelector(sel); };
    var lines = get(".reader-lines");
    var current = get(".reader-cue");
    var lang = get("[data-language]");
    var ruby = get("[data-readings]");
    var range = get("input[type=range]");
    var time = get("output");
    var play = get("[data-play]");
    var screen = get(".reader-screen");
    var sync = get(".reader-sync");
    var status = get('[role="status"]');
    var full = get("[data-fullscreen]");
    var player = null;
    var max = Number(range.max);
    var position = 0, origin = 0, timer = null, active = null;
    var cues = Array.from(lines.children, function (row) {
      var button = document.createElement("button");
      var stamp = row.querySelector("time");
      button.type = "button";
      button.setAttribute("aria-label", "Jump to " + stamp.textContent);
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
      position = player ? seconds : Math.max(0, Math.min(max, seconds));
      if (!player && position >= max) pause();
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
      if (player) return player.seek(seconds);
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
    if (document.fullscreenEnabled) {
      full.hidden = false;
      full.addEventListener("click", function () {
        if (document.fullscreenElement === screen) document.exitFullscreen();
        else screen.requestFullscreen().catch(function () { full.hidden = true; });
      });
      screen.addEventListener("fullscreenchange", function () {
        full.textContent = document.fullscreenElement === screen ? "Exit full screen" : "Full screen with subtitles";
      });
    }
    seek(0);
    return function (frame, reset) {
      pause();
      if (player) player.stop();
      if (document.fullscreenElement === screen) document.exitFullscreen();
      get(".reader-controls").hidden = get(".reader-hint").hidden = !!frame;
      sync.hidden = !frame;
      status.textContent = frame ? "Connecting to video…" : "";
      player = frame ? connect(frame, render, status) : null;
      render(frame || reset ? 0 : position);
      if (frame || reset) lines.scrollTop = 0;
    };
  }

  document.querySelectorAll(".chronicle-player").forEach(function (panel) {
    var load = panel.querySelector("[data-embed]");
    var reader = panel.matches(".subtitle-reader") ? setupReader(panel) : null;
    var frame = null;
    function open() {
      if (frame) return;
      var url = new URL(load.dataset.embed);
      if (reader) url.searchParams.set("origin", location.origin);
      frame = document.createElement("iframe");
      frame.src = url.href;
      frame.title = load.textContent.replace(/^Load /, "");
      frame.allowFullscreen = true;
      if (reader) reader(frame);
      load.replaceWith(frame);
      if (panel.matches(":target")) frame.focus();
    }
    function close(reset) {
      if (reader) reader(null, reset);
      if (frame) frame.replaceWith(load);
      frame = null;
    }
    load.addEventListener("click", open);
    if (reader) panel.querySelector("[data-unload]").addEventListener("click", function () {
      close(false);
      load.focus({ preventScroll: true });
    });
    // A shareable fragment may show the transcript, but never loads a third
    // party until the visitor chooses a watch link or the player button.
    document.querySelectorAll('[data-watch][href="#' + panel.id + '"]').forEach(function (link) {
      link.addEventListener("click", function (e) {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && !e.button) open();
      });
    });
    window.addEventListener("hashchange", function () {
      if (!panel.matches(":target")) close(true);
    });
    window.addEventListener("pagehide", function () { close(true); });
  });
})();
