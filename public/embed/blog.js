/*
 * Blog widget for SantaFeHillsSD.com and LomasVerdesEstates.com.
 * Pulls posts written in pacificfriendlyrealty.com/admin into the static sites.
 *
 *   <script src="https://www.pacificfriendlyrealty.com/embed/blog.js" data-site="santafe" defer></script>
 *
 * - <div data-pfr-posts data-prefix="blog/" data-limit="3"> gets post cards (added
 *   in front of any cards already in the page). With data-empty="hide" the
 *   surrounding <section> stays hidden when there are no posts; with
 *   data-empty-text="..." that message is shown instead.
 * - <main id="pfr-post"> on blog/post.html renders the post named by ?slug=.
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var site = script.getAttribute("data-site");
  var api = script.getAttribute("data-api") || new URL(script.src).origin;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmt(iso) {
    try {
      return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
    } catch (e) {
      return "";
    }
  }
  function cssUrl(u) {
    return "url(\"" + String(u).replace(/["\\\n]/g, "") + "\")";
  }
  function track(e, slug, label) {
    try {
      var b = JSON.stringify({ s: site, u: location.href, e: e, p: slug, l: label || "" });
      var u = api + "/api/track";
      if (!(navigator.sendBeacon && navigator.sendBeacon(u, new Blob([b], { type: "text/plain" }))))
        fetch(u, { method: "POST", body: b, keepalive: true, mode: "no-cors" });
    } catch (err) {}
  }

  function get(params) {
    return fetch(api + "/api/blog?site=" + encodeURIComponent(site) + params).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  function card(p, prefix) {
    var img = p.coverImage
      ? '<div class="pimg" style="background-image:' + esc(cssUrl(p.coverImage)) + '" role="img" aria-label="' + esc(p.coverAlt) + '"></div>'
      : '<div class="pimg pimg-empty"></div>';
    return (
      '<a class="post-card" href="' + esc(prefix + "post.html?slug=" + encodeURIComponent(p.slug)) + '">' +
      img +
      '<div class="pb"><div class="meta">' + esc(fmt(p.publishAt)) + "</div><h3>" + esc(p.title) + "</h3><p>" + esc(p.excerpt) +
      '</p><div class="more-link">Read article &rarr;</div></div></a>'
    );
  }

  // ---------- Lists (home page + blog index) ----------
  var lists = document.querySelectorAll("[data-pfr-posts]");
  var listReq = null;
  if (lists.length) {
    listReq = get("").then(function (data) {
      var posts = data.posts || [];
      lists.forEach(function (el) {
        var prefix = el.getAttribute("data-prefix") || "";
        var limit = parseInt(el.getAttribute("data-limit") || "0", 10);
        var html = posts.map(function (p) { return card(p, prefix); }).join("");
        el.insertAdjacentHTML("afterbegin", html);
        var cards = el.querySelectorAll(".post-card");
        if (limit) for (var i = limit; i < cards.length; i++) cards[i].remove();
        if (el.querySelectorAll(".post-card").length >= 3) el.classList.add("three");
        showEmpty(el);
      });
      return posts;
    });
    listReq.catch(function () {
      lists.forEach(showEmpty);
    });
  }

  function showEmpty(el) {
    if (el.querySelector(".post-card")) return;
    var sec = el.closest("section");
    if (el.getAttribute("data-empty") === "hide" && sec) sec.style.display = "none";
    var text = el.getAttribute("data-empty-text");
    if (text && !el.querySelector(".pfr-empty")) {
      el.insertAdjacentHTML("afterend", '<p class="pfr-empty" style="color:var(--muted)">' + esc(text) + "</p>");
    }
  }

  var ICONS = {
    fb: "M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.4V21z",
    x: "M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z",
    li: "M6.9 8.8H3.6V20h3.3zM5.2 3.5a1.9 1.9 0 100 3.8 1.9 1.9 0 000-3.8zM20.4 13.6c0-3-.6-5.1-4.1-5.1-1.7 0-2.8.9-3.2 1.8h-.1V8.8H9.8V20h3.3v-5.5c0-1.5.3-2.9 2.1-2.9s1.8 1.7 1.8 3V20h3.4z",
    mail: "M3 5h18a1 1 0 011 1v12a1 1 0 01-1 1H3a1 1 0 01-1-1V6a1 1 0 011-1zm1 2.6V17h16V7.6l-8 5.3zM5.8 7l6.2 4.1L18.2 7z",
    link: "M8.8 15.2a1 1 0 010-1.4l5-5a1 1 0 111.4 1.4l-5 5a1 1 0 01-1.4 0zM7.8 20.2A4 4 0 015 13.3l2.5-2.5a1 1 0 011.4 1.4l-2.5 2.5a2 2 0 002.8 2.8l2.5-2.5a1 1 0 011.4 1.4l-2.5 2.5a4 4 0 01-2.8 1.3zM16 13.6a1 1 0 01-.7-1.7l2.5-2.5a2 2 0 00-2.8-2.8l-2.5 2.5a1 1 0 01-1.4-1.4l2.5-2.5a4 4 0 015.6 5.6l-2.5 2.5a1 1 0 01-.7.3z",
    check: "M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 11-11-1.4-1.4z",
  };
  function svg(d) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  }
  function icon(tag, net, href, d) {
    var label = net === "Copy link" ? "Copy link" : "Share on " + net;
    if (net === "Email") label = "Share by email";
    return tag === "a"
      ? '<a data-net="' + net + '" href="' + href + '"' + (net === "Email" ? "" : ' target="_blank" rel="noopener"') + ' aria-label="' + label + '" title="' + label + '">' + svg(d) + "</a>"
      : '<button type="button" data-net="' + net + '" aria-label="' + label + '" title="' + label + '">' + svg(d) + "</button>";
  }

  // ---------- Comments (held for Lara's approval; email/phone never shown) ----------
  var CONSENT = "It's OK for Lara to call or text me about my question.";
  var REMEMBER = "pfr-commenter";
  var THUMB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>';
  var BUBBLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var COMMENTS_CSS =
    ".pfr-comments{margin:48px 0 0;padding-top:32px;border-top:1px solid var(--line,#E3DED4);color:var(--ink,#1B2B38);font-size:16px;line-height:1.6}" +
    ".pfr-comments h2,.pfr-comments .pfr-c-box h3{font-family:'Playfair Display',Georgia,serif;font-weight:600;color:var(--ink,#1B2B38);margin:0}" +
    ".pfr-comments h2{font-size:clamp(24px,1.5vw + 18px,28px)}.pfr-comments h2 span{font-family:inherit;font-size:16px;font-weight:400;color:var(--muted,#5D6D7A);margin-left:6px}" +
    ".pfr-comments .pfr-c-intro{color:var(--muted,#5D6D7A);margin:6px 0 0}" +
    ".pfr-comments .pfr-c-list{list-style:none;margin:28px 0 0;padding:0}.pfr-comments .pfr-c-list>li+li{margin-top:28px}" +
    ".pfr-c{display:flex;gap:12px}.pfr-comments .pfr-c-av{width:42px;height:42px;border-radius:50%;flex:none;background:var(--navy,#123A57);color:#fff;font-weight:600;display:flex;align-items:center;justify-content:center;text-transform:uppercase;object-fit:cover}" +
    ".pfr-comments .pfr-c-main{min-width:0;flex:1}.pfr-comments .pfr-c-head{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}.pfr-comments .pfr-c-name{font-weight:600}" +
    ".pfr-comments .pfr-c-badge{background:var(--navy,#123A57);color:#fff;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:500}.pfr-comments .pfr-c-date{font-size:13px;color:var(--muted,#5D6D7A)}" +
    ".pfr-comments .pfr-c-body{margin:6px 0 0;white-space:pre-line;overflow-wrap:anywhere}" +
    ".pfr-comments .pfr-c-actions{display:flex;gap:4px;margin:2px 0 0 -10px}.pfr-comments .pfr-c-actions button{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 10px;border:0;background:none;border-radius:999px;color:var(--muted,#5D6D7A);font:inherit;font-size:14px;cursor:pointer}" +
    ".pfr-comments .pfr-c-actions button:hover,.pfr-comments .pfr-c-actions button[aria-pressed=true]{color:var(--ink,#1B2B38)}.pfr-comments .pfr-c-actions button[aria-pressed=true]{font-weight:600}" +
    ".pfr-comments .pfr-c-actions svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.pfr-comments .pfr-c-actions button[aria-pressed=true] svg{fill:var(--sun,#F2A35B)}" +
    ".pfr-comments .pfr-c-replies{margin:18px 0 0 14px;padding-left:16px;border-left:2px solid var(--line,#E3DED4)}.pfr-comments .pfr-c-replies>*+*{margin-top:18px}" +
    ".pfr-comments .pfr-c-box{margin-top:36px;background:var(--sand,#F7F3EC);border:1px solid var(--line,#E3DED4);border-radius:20px;padding:20px}.pfr-comments .pfr-c-box h3{font-size:22px}" +
    ".pfr-comments .pfr-c-form{display:grid;gap:16px;margin-top:16px}.pfr-comments .pfr-c-form label{display:block}.pfr-comments .pfr-c-form label>span{display:block;font-size:14px;font-weight:600;margin-bottom:6px}.pfr-comments .pfr-c-form small{font-size:14px;font-weight:400;color:var(--muted,#5D6D7A)}" +
    ".pfr-comments .pfr-c-form input[type=text],.pfr-comments .pfr-c-form input[type=email],.pfr-comments .pfr-c-form input[type=tel],.pfr-comments .pfr-c-form textarea{display:block;width:100%;box-sizing:border-box;height:48px;border:1px solid rgba(27,43,56,.28);border-radius:12px;background:#fff;padding:0 14px;font:inherit;font-size:16px;color:var(--ink,#1B2B38)}" +
    ".pfr-comments .pfr-c-form textarea{height:auto;min-height:112px;padding:12px 14px;resize:vertical}.pfr-comments .pfr-c-form input:focus,.pfr-comments .pfr-c-form textarea:focus{outline:2px solid var(--teal,#1E9BA8);outline-offset:1px;border-color:var(--ink,#1B2B38)}" +
    ".pfr-comments .pfr-c-ok{display:flex!important;gap:10px;align-items:flex-start;cursor:pointer}.pfr-comments .pfr-c-ok input{width:20px;height:20px;margin:2px 0 0;flex:none;accent-color:var(--navy,#123A57)}" +
    ".pfr-comments .pfr-c-foot{display:flex;flex-wrap:wrap-reverse;align-items:center;justify-content:space-between;gap:12px}.pfr-comments .pfr-c-foot p{margin:0;font-size:13px;color:var(--muted,#5D6D7A)}.pfr-comments .pfr-c-btns{display:flex;gap:8px;flex:1 1 auto;justify-content:flex-end}" +
    ".pfr-comments .pfr-c-btns button{height:48px;border-radius:999px;font:inherit;font-size:14px;font-weight:600;padding:0 22px;cursor:pointer}.pfr-comments .pfr-c-submit{border:0;background:var(--navy,#123A57);color:#fff}.pfr-comments .pfr-c-submit:disabled{opacity:.5;cursor:not-allowed}.pfr-comments .pfr-c-cancel{background:none;border:1px solid rgba(27,43,56,.28);color:var(--ink,#1B2B38)}" +
    ".pfr-comments .pfr-c-err{color:#9b3522;font-size:14px;margin:0}.pfr-comments .pfr-c-done{display:flex;gap:12px;align-items:flex-start;background:#fff;border-radius:16px;padding:16px 18px;margin-top:16px}.pfr-comments .pfr-c-done b{flex:none;width:28px;height:28px;border-radius:50%;background:var(--teal,#1E9BA8);color:#fff;display:flex;align-items:center;justify-content:center}" +
    ".pfr-comments .pfr-c-hp,.pfr-comments [hidden]{display:none!important}" +
    ".pfr-comments .pfr-c-dlg{width:calc(100% - 32px);max-width:440px;max-height:calc(100dvh - 32px);overflow:auto;border:0;border-radius:24px;padding:0;margin:auto;background:var(--sand,#F7F3EC);color:var(--ink,#1B2B38);box-shadow:0 30px 80px rgba(0,0,0,.35)}" +
    ".pfr-comments .pfr-c-dlg::backdrop{background:rgba(12,42,64,.6)}.pfr-comments .pfr-c-dlg .pfr-c-form{grid-template-columns:1fr;margin:0;padding:22px}" +
    ".pfr-comments .pfr-c-dlg-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}.pfr-comments .pfr-c-dlg h2{font-size:22px;line-height:1.25;margin:0;padding:0}" +
    ".pfr-comments .pfr-c-x{flex:none;width:44px;height:44px;margin:-8px -10px 0 0;border:0;border-radius:50%;background:none;color:var(--muted,#5D6D7A);font:inherit;font-size:26px;line-height:1;cursor:pointer}.pfr-comments .pfr-c-x:hover{background:rgba(27,43,56,.08);color:var(--ink,#1B2B38)}" +
    ".pfr-comments .pfr-c-dlg-intro{margin:-6px 0 0;color:var(--ink,#1B2B38)}.pfr-comments .pfr-c-quote{margin:0;background:#fff;border-radius:12px;padding:10px 14px;font-size:14px;color:var(--muted,#5D6D7A);white-space:pre-line;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}" +
    ".pfr-comments .pfr-c-note{margin:0;font-size:13px;color:var(--muted,#5D6D7A)}" +
    "@media(min-width:640px){.pfr-comments .pfr-c-replies{margin-left:54px}.pfr-comments .pfr-c-box{padding:28px}.pfr-comments .pfr-c-dlg .pfr-c-form{padding:28px}.pfr-comments .pfr-c-dlg .pfr-c-btns{flex:none}}" +
    "@media(max-width:639px){.pfr-comments .pfr-c-btns{flex-basis:100%}.pfr-comments .pfr-c-submit{flex:1}.pfr-comments .pfr-c-dlg .pfr-c-btns{flex-direction:column-reverse}.pfr-comments .pfr-c-dlg .pfr-c-btns button{width:100%;flex:none}}";

  function shortDate(iso) {
    try {
      return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
    } catch (e) {
      return "";
    }
  }
  function remembered() {
    try {
      return JSON.parse(localStorage.getItem(REMEMBER) || "null") || {};
    } catch (e) {
      return {};
    }
  }

  function renderComments(slug, body) {
    if (!document.getElementById("pfr-c-css")) {
      var st = document.createElement("style");
      st.id = "pfr-c-css";
      st.textContent = COMMENTS_CSS;
      document.head.appendChild(st);
    }
    var sec = document.createElement("section");
    sec.className = "pfr-comments";
    sec.id = "comments";
    sec.setAttribute("aria-labelledby", "pfr-c-title");
    var article = document.querySelector("#pfr-post article.post");
    if (article) article.appendChild(sec);
    else ($("pfr-share") && $("pfr-share").parentNode === body.parentNode ? $("pfr-share") : body).insertAdjacentElement("afterend", sec);

    var comments = [];
    var n = 0;
    // Lara's photo for her answers: the one this page already shows, else the main site's.
    var pagePhoto = document.querySelector(".p-who img, .cta-box img");
    var laraPhoto = pagePhoto ? pagePhoto.src : api + "/images/lara-headshot.jpg";

    function item(c, canReply) {
      var av = c.isAdmin
        ? '<img class="pfr-c-av" src="' + esc(laraPhoto) + '" alt="" width="42" height="42">'
        : '<span class="pfr-c-av" aria-hidden="true">' + esc(c.name.charAt(0)) + "</span>";
      return (
        '<article class="pfr-c">' + av + '<div class="pfr-c-main"><div class="pfr-c-head"><span class="pfr-c-name">' + esc(c.name) + "</span>" +
        (c.isAdmin ? '<span class="pfr-c-badge">REALTOR&reg; &middot; Author</span>' : "") +
        '<time class="pfr-c-date" datetime="' + esc(c.createdAt) + '">' + esc(shortDate(c.createdAt)) + "</time></div>" +
        '<p class="pfr-c-body">' + esc(c.body) + "</p>" +
        '<div class="pfr-c-actions"><button type="button" data-like="' + esc(c.id) + '" aria-pressed="' + (c.liked ? "true" : "false") + '" aria-label="' +
        (c.liked ? "Remove your like" : "Like this comment") + " (" + c.likes + ')">' + THUMB + "<span>" + (c.likes > 0 ? c.likes : "Like") + "</span></button>" +
        (canReply ? '<button type="button" data-reply="' + esc(c.id) + '" data-name="' + esc(c.name) + '" aria-expanded="false">' + BUBBLE + "Reply</button>" : "") +
        "</div></div></article>"
      );
    }

    var PRIVACY = '<a href="' + esc(api + "/privacy") + '" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;text-underline-offset:3px">Privacy Policy</a>';

    // Step 1, inline: only the comment. Step 2 (pop-up after "Post"): who you are.
    function form(parentId, parentName) {
      return (
        '<form class="pfr-c-form" novalidate' + (parentId ? ' data-parent="' + esc(parentId) + '" aria-label="Reply to ' + esc(parentName) + '"' : ' aria-label="Write a comment"') + ">" +
        (parentName ? '<p class="pfr-c-note">Replying to ' + esc(parentName) + "</p>" : "") +
        '<label><span>' + (parentId ? "Your reply" : "Your comment or question") + '</span><textarea name="body" required minlength="2" maxlength="3000" rows="4" placeholder="' +
        (parentId ? "Write your reply to " + esc(parentName) + "…" : "Write your comment or question…") + '"></textarea></label>' +
        '<div class="pfr-c-foot"><p>Comments appear after Lara reviews them. ' + PRIVACY + '</p><div class="pfr-c-btns">' +
        (parentId ? '<button type="button" class="pfr-c-cancel" data-cancel>Cancel</button>' : "") +
        '<button type="submit" class="pfr-c-submit" disabled>' + (parentId ? "Post reply" : "Post comment") + "</button></div></div></form>"
      );
    }

    function dialogHtml() {
      return (
        '<dialog class="pfr-c-dlg" aria-labelledby="pfr-c-dlg-t"><form class="pfr-c-form" novalidate>' +
        '<div class="pfr-c-dlg-head"><h2 id="pfr-c-dlg-t">Almost there</h2><button type="button" class="pfr-c-x" data-close aria-label="Close">&times;</button></div>' +
        '<p class="pfr-c-dlg-intro">Tell us who you are so Lara can reply. Your email and phone are never shown.</p>' +
        '<p class="pfr-c-quote" data-quote></p>' +
        '<input class="pfr-c-hp" type="text" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<label><span>Name</span><input type="text" name="name" required maxlength="80" autocomplete="name"></label>' +
        '<label><span>Email <small>(not published)</small></span><input type="email" name="email" required maxlength="254" autocomplete="email"></label>' +
        '<label><span>Phone <small>(optional, not published)</small></span><input type="tel" name="phone" maxlength="30" autocomplete="tel" inputmode="tel"></label>' +
        '<label class="pfr-c-ok" for="pfr-c-ok" hidden><input id="pfr-c-ok" type="checkbox" name="contactOk">' + esc(CONSENT) + "</label>" +
        '<p class="pfr-c-err" role="alert" hidden></p>' +
        '<div class="pfr-c-foot"><div class="pfr-c-btns"><button type="button" class="pfr-c-cancel" data-close data-back>Back</button><button type="submit" class="pfr-c-submit">Post comment</button></div></div>' +
        '<p class="pfr-c-note">Comments appear after Lara reviews them. ' + PRIVACY + "</p></form></dialog>"
      );
    }

    // Header + list redraw on load; the form box is built once so typing is never lost.
    sec.innerHTML =
      '<h2 id="pfr-c-title">Comments</h2>' +
      '<p class="pfr-c-intro">Have a question about this topic? Ask below. Lara reads and answers every comment.</p>' +
      '<div data-list></div><div class="pfr-c-box"><h3>Be the first to comment</h3>' + form() + "</div>" + dialogHtml();

    var dlg = sec.querySelector(".pfr-c-dlg");
    var details = dlg.querySelector("form");
    var source = null; // the inline form whose comment is being posted

    function drawList() {
      n = comments.reduce(function (t, c) { return t + 1 + c.replies.length; }, 0);
      $("pfr-c-title").innerHTML = "Comments" + (n ? "<span>(" + n + ")</span>" : "");
      sec.querySelector(".pfr-c-box h3").textContent = comments.length ? "Join the conversation" : "Be the first to comment";
      sec.querySelector("[data-list]").innerHTML = comments.length
        ? '<ol class="pfr-c-list">' +
          comments.map(function (c) {
            return "<li>" + item(c, true) + '<div class="pfr-c-replies" data-thread="' + esc(c.id) + '"' + (c.replies.length ? "" : " hidden") + ">" +
              c.replies.map(function (r) { return item(r, false); }).join("") + "</div></li>";
          }).join("") + "</ol>"
        : "";
    }

    function find(id) {
      for (var i = 0; i < comments.length; i++) {
        if (comments[i].id === id) return comments[i];
        for (var j = 0; j < comments[i].replies.length; j++) if (comments[i].replies[j].id === id) return comments[i].replies[j];
      }
      return null;
    }

    function setLike(btn, c) {
      btn.setAttribute("aria-pressed", c.liked ? "true" : "false");
      btn.setAttribute("aria-label", (c.liked ? "Remove your like" : "Like this comment") + " (" + c.likes + ")");
      btn.querySelector("span").textContent = c.likes > 0 ? c.likes : "Like";
    }

    sec.addEventListener("click", function (e) {
      var likeBtn = e.target.closest("[data-like]");
      if (likeBtn) {
        var c = find(likeBtn.getAttribute("data-like"));
        if (!c) return;
        var before = { liked: c.liked, likes: c.likes };
        c.liked = !c.liked;
        c.likes += c.liked ? 1 : -1;
        setLike(likeBtn, c);
        fetch(api + "/api/comments/" + encodeURIComponent(c.id) + "/like", { method: "POST" })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function (d) { c.liked = d.liked; c.likes = d.likes; setLike(likeBtn, c); })
          .catch(function () { c.liked = before.liked; c.likes = before.likes; setLike(likeBtn, c); });
        return;
      }
      var replyBtn = e.target.closest("[data-reply]");
      if (replyBtn) {
        var id = replyBtn.getAttribute("data-reply");
        var thread = sec.querySelector('[data-thread="' + id + '"]');
        var open = thread.querySelector("form");
        if (open) {
          open.remove();
          if (!thread.querySelector(".pfr-c")) thread.hidden = true;
          replyBtn.setAttribute("aria-expanded", "false");
        } else {
          thread.hidden = false;
          thread.insertAdjacentHTML("beforeend", form(id, replyBtn.getAttribute("data-name")));
          replyBtn.setAttribute("aria-expanded", "true");
          thread.querySelector("textarea").focus();
        }
        return;
      }
      if (e.target.closest("[data-close]")) {
        dlg.close();
        return;
      }
      if (e.target.closest("[data-cancel]")) {
        var f = e.target.closest("form");
        var th = f.parentNode;
        var rb = sec.querySelector('[data-reply="' + f.getAttribute("data-parent") + '"]');
        f.remove();
        if (rb) rb.setAttribute("aria-expanded", "false");
        if (!th.querySelector(".pfr-c")) th.hidden = true;
      }
    });

    sec.addEventListener("input", function (e) {
      if (e.target.name === "body") e.target.form.querySelector(".pfr-c-submit").disabled = e.target.value.trim().length < 2;
      if (e.target.name === "phone") details.querySelector(".pfr-c-ok").hidden = !e.target.value.trim();
    });

    function openDetails(f) {
      var text = f.elements.body.value.trim();
      if (text.length < 2) return;
      source = f;
      var reply = !!f.getAttribute("data-parent");
      var me = remembered();
      if (!details.elements.name.value && me.name) details.elements.name.value = me.name;
      if (!details.elements.email.value && me.email) details.elements.email.value = me.email;
      details.querySelector("[data-quote]").textContent = text;
      details.querySelector("[data-back]").textContent = reply ? "Back to my reply" : "Back to my comment";
      details.querySelector(".pfr-c-submit").textContent = reply ? "Post reply" : "Post comment";
      details.querySelector(".pfr-c-err").hidden = true;
      dlg.showModal();
      (!details.elements.name.value ? details.elements.name : !details.elements.email.value ? details.elements.email : details.elements.phone).focus();
    }

    sec.addEventListener("submit", function (e) {
      e.preventDefault();
      if (e.target !== details) return openDetails(e.target);
      var f = details;
      var err = f.querySelector(".pfr-c-err");
      var btn = f.querySelector(".pfr-c-submit");
      var v = function (name) { return (f.elements[name].value || "").trim(); };
      var parentId = source && source.getAttribute("data-parent");
      err.hidden = true;
      var problem = !v("name") ? "Please add your name." : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email")) ? "Please add a valid email address." : "";
      if (problem) {
        err.textContent = problem;
        err.hidden = false;
        return;
      }
      btn.disabled = true;
      btn.textContent = "Posting…";
      fetch(api + "/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site: site,
          slug: slug,
          parentId: parentId || undefined,
          name: v("name"),
          email: v("email"),
          phone: v("phone"),
          contactOk: f.elements.contactOk.checked && !!v("phone"),
          body: source.elements.body.value,
          company: f.elements.company.value,
        }),
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) throw new Error(d.error || "Couldn't post your comment. Please try again.");
          });
        })
        .then(function () {
          try { localStorage.setItem(REMEMBER, JSON.stringify({ name: v("name"), email: v("email") })); } catch (x) {}
          dlg.close();
          f.elements.phone.value = "";
          f.elements.contactOk.checked = false;
          f.querySelector(".pfr-c-ok").hidden = true;
          var done = document.createElement("div");
          done.className = "pfr-c-done";
          done.setAttribute("role", "status");
          done.innerHTML = "<b>" + svg(ICONS.check).replace("<svg", '<svg width="16" height="16" fill="currentColor"') + "</b><span>Thanks! Your " +
            (parentId ? "reply" : "comment") + " will appear here once Lara has reviewed it.</span>";
          source.replaceWith(done);
          source = null;
        })
        .catch(function (x) {
          err.textContent = x.message;
          err.hidden = false;
        })
        .then(function () {
          btn.disabled = false;
          btn.textContent = parentId ? "Post reply" : "Post comment";
        });
    });

    fetch(api + "/api/comments?site=" + encodeURIComponent(site) + "&slug=" + encodeURIComponent(slug))
      .then(function (r) { return r.ok ? r.json() : { comments: [] }; })
      .then(function (d) {
        comments = d.comments || [];
        if (comments.length) drawList();
      })
      .catch(function () {});
  }

  // ---------- Single post ----------
  var root = document.getElementById("pfr-post");
  if (!root) return;
  var slug = new URLSearchParams(location.search).get("slug");
  var $ = function (id) { return document.getElementById(id); };

  function notFound() {
    $("pfr-title").textContent = "Article not found";
    $("pfr-date").textContent = "";
    if ($("pfr-cover")) $("pfr-cover").hidden = true;
    if ($("pfr-excerpt")) $("pfr-excerpt").hidden = true;
    if ($("pfr-share")) $("pfr-share").innerHTML = "";
    $("pfr-body").innerHTML = '<p>This article may have moved. <a href="index.html">See all articles &rarr;</a></p>';
    document.title = "Article not found";
    var robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
  }
  function setMeta(sel, attr, value) {
    var m = document.head.querySelector(sel);
    if (m) m.setAttribute(attr, value);
  }

  if (!slug) return notFound();
  get("&slug=" + encodeURIComponent(slug))
    .then(function (data) {
      var p = data.post;
      var siteName = root.getAttribute("data-site-name") || "";
      var seoTitle = p.seoTitle || p.title;
      var seoDesc = p.seoDescription || p.excerpt;
      document.title = seoTitle + (siteName ? " | " + siteName : "");
      setMeta('meta[name="description"]', "content", seoDesc);
      setMeta('meta[property="og:title"]', "content", seoTitle);
      setMeta('meta[property="og:description"]', "content", seoDesc);
      setMeta('link[rel="canonical"]', "href", p.canonical);
      setMeta('meta[property="og:url"]', "content", p.canonical);
      if (p.coverImage) {
        // Full cover photo under the title (never cropped behind text:
        // many covers have words baked into the image).
        var fig = $("pfr-cover");
        if (!fig) {
          fig = document.createElement("figure");
          fig.className = "pfr-cover";
          fig.appendChild(document.createElement("img"));
          $("pfr-hero").classList.add("has-cover");
          $("pfr-hero").insertAdjacentElement("afterend", fig);
        }
        var im = fig.querySelector("img");
        im.src = p.coverImage;
        im.alt = p.coverAlt || "";
        fig.hidden = false;
        var og = document.createElement("meta");
        og.setAttribute("property", "og:image");
        og.content = p.coverImage;
        document.head.appendChild(og);
      }
      $("pfr-title").textContent = p.title;
      var editorial = !!$("pfr-excerpt"); // newer post.html layout
      $("pfr-date").textContent = (editorial ? "Published " : "") + fmt(p.publishAt) + " · " + p.readingMinutes + " min read";

      // Post HTML is sanitized by the server when it is saved.
      var body = $("pfr-body");
      body.innerHTML = p.contentHtml;

      if (editorial) {
        // The page already shows the author, so drop a first line like "By Lara, eXp Realty".
        var first = body.firstElementChild;
        if (first && first.tagName === "P" && /^by\s/i.test(first.textContent.trim()) && first.textContent.length < 60) first.remove();
        // Subtitle: only a real summary, not the auto-made start of the article.
        var flat = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
        var sub = p.seoDescription || p.excerpt || "";
        var bodyText = flat(p.contentHtml.replace(/<[^>]+>/g, " "));
        var head = flat(sub.replace(/(\u2026|\.\.\.)\s*$/, ""));
        if (sub && head && bodyText.indexOf(head.slice(0, 80)) === -1) {
          $("pfr-excerpt").textContent = sub;
          $("pfr-excerpt").hidden = false;
        }
      }

      // Topics under the title
      if (p.tags && p.tags.length) {
        var tags = $("pfr-tags");
        if (!tags) {
          tags = document.createElement("div");
          tags.className = "pfr-tags";
          $("pfr-title").insertAdjacentElement("afterend", tags);
        }
        tags.innerHTML = p.tags.map(function (t) {
          t = String(t);
          return "<span>" + esc(editorial ? t.charAt(0).toUpperCase() + t.slice(1) : t) + "</span>";
        }).join("");
      }

      // Share buttons after the article
      var url = location.href.split("#")[0];
      var u = encodeURIComponent(url), t = encodeURIComponent(p.title);
      var share = $("pfr-share");
      if (share) {
        // Icon buttons next to the author
        share.innerHTML =
          icon("a", "Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + u, ICONS.fb) +
          icon("a", "X", "https://twitter.com/intent/tweet?url=" + u + "&text=" + t, ICONS.x) +
          icon("a", "LinkedIn", "https://www.linkedin.com/sharing/share-offsite/?url=" + u, ICONS.li) +
          icon("a", "Email", "mailto:?subject=" + t + "&body=" + u, ICONS.mail) +
          icon("button", "Copy link", "", ICONS.link);
      } else {
        share = document.createElement("div");
        share.className = "pfr-share";
        share.innerHTML =
          "<b>Share</b>" +
          '<a data-net="Facebook" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + u + '">Facebook</a>' +
          '<a data-net="X" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?url=' + u + "&text=" + t + '">X</a>' +
          '<a data-net="LinkedIn" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=' + u + '">LinkedIn</a>' +
          '<a data-net="Email" href="mailto:?subject=' + t + "&body=" + u + '">Email</a>' +
          '<button type="button" data-net="Copy link">Copy link</button>';
        body.insertAdjacentElement("afterend", share);
      }
      share.addEventListener("click", function (e) {
        var el = e.target.closest("[data-net]");
        if (!el) return;
        track("share", p.slug, el.getAttribute("data-net"));
        if (el.tagName === "BUTTON") {
          try {
            navigator.clipboard.writeText(url);
            if (el.querySelector("svg")) {
              el.classList.add("ok");
              el.innerHTML = svg(ICONS.check);
              el.setAttribute("aria-label", "Link copied");
            } else el.textContent = "Copied!";
          } catch (err) {}
        }
      });

      // Reading progress bar + "read halfway / to the end"
      var bar = document.createElement("div");
      bar.className = "pfr-progress";
      bar.innerHTML = "<span></span>";
      document.body.appendChild(bar);
      var sent = {};
      function onScroll() {
        var r = body.getBoundingClientRect();
        var total = r.height - innerHeight * 0.6;
        var pr = Math.min(1, Math.max(0, (innerHeight * 0.4 - r.top) / Math.max(1, total)));
        bar.firstChild.style.transform = "scaleX(" + pr + ")";
        if (pr >= 0.5 && !sent.h) { sent.h = 1; track("read50", p.slug); }
        if (pr >= 0.95 && !sent.f) { sent.f = 1; track("read100", p.slug); }
      }
      addEventListener("scroll", onScroll, { passive: true });
      onScroll();

      // Clicks on buttons and links inside the article
      body.addEventListener("click", function (e) {
        var a = e.target.closest("a");
        if (!a) return;
        var isBtn = !!a.closest('[data-type="button"]');
        var label = (a.textContent || "").trim().slice(0, 50);
        if (!isBtn) {
          var dest = /^tel:/.test(a.href) ? "phone" : /^mailto:/.test(a.href) ? "email" : a.hostname.replace(/^www\./, "");
          label = (label || "Link") + " \u2192 " + dest;
        }
        track("click", p.slug, (isBtn ? "Button: " : "") + label);
      });

      var ld = document.createElement("script");
      ld.type = "application/ld+json";
      ld.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: p.title,
        description: p.excerpt,
        datePublished: p.publishAt,
        image: p.coverImage || undefined,
        author: { "@type": "Person", name: "Lara Gabriele" },
        publisher: { "@type": "Organization", name: "Pacific Friendly Realty" },
        mainEntityOfPage: p.canonical,
      }).replace(/</g, "\\u003c");
      document.head.appendChild(ld);

      renderComments(p.slug, body);

      return get("").then(function (list) {
        var max = editorial ? 3 : 2;
        var others = (list.posts || []).filter(function (q) { return q.slug !== p.slug; }).slice(0, max);
        var more = $("pfr-more");
        if (more && !others.length && !more.querySelector(".post-card")) more.style.display = "none";
        if (more && others.length) {
          more.style.display = "";
          more.querySelector(".posts").insertAdjacentHTML("afterbegin", others.map(function (q) { return card(q, ""); }).join(""));
          var cards = more.querySelectorAll(".post-card");
          for (var i = max; i < cards.length; i++) cards[i].remove();
        }
      });
    })
    .catch(notFound);
})();
