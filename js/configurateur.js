/* Espace client du Configurateur : connexion, inscription, puis affichage du configurateur. */
(function () {
  "use strict";
  var API = "https://gestion.lametalleriedusud.com/api/configurateur";
  var CLE = "mds-configurateur-session";
  var $ = function (id) { return document.getElementById(id); };
  var page = $("cfg-page"), accueil = $("cfg-accueil"), espace = $("cfg-espace"), cadre = $("cfg-cadre");
  var fc = $("form-connexion"), fi = $("form-inscription"), envoye = $("cfg-envoye");
  var oc = $("onglet-connexion"), oi = $("onglet-inscription");

  // L'en-tête reste en version claire sur cette page (pas de photo derrière).
  var entete = $("site-header");
  var clair = function () { if (entete && !entete.classList.contains("scrolled")) entete.classList.add("scrolled"); };
  if (entete) new MutationObserver(clair).observe(entete, { attributes: true, attributeFilter: ["class"] });
  clair();

  function lire() { try { return JSON.parse(sessionStorage.getItem(CLE) || "null"); } catch (e) { return null; } }
  function ecrire(v) { try { if (v) sessionStorage.setItem(CLE, JSON.stringify(v)); else sessionStorage.removeItem(CLE); } catch (e) { /* stockage indisponible */ } }

  function onglet(inscription) {
    oc.setAttribute("aria-selected", String(!inscription)); oi.setAttribute("aria-selected", String(inscription));
    fc.hidden = inscription; fi.hidden = !inscription; envoye.hidden = true;
  }
  oc.addEventListener("click", function () { onglet(false); });
  oi.addEventListener("click", function () { onglet(true); });

  function message(el, texte) { el.textContent = texte || ""; el.hidden = !texte; }
  function marquer(form, champ) {
    Array.prototype.forEach.call(form.querySelectorAll("input"), function (i) { i.removeAttribute("aria-invalid"); });
    var i = champ && form.querySelector('[name="' + champ + '"]');
    if (i) { i.setAttribute("aria-invalid", "true"); i.focus(); }
  }
  function occupe(form, oui, libelle) {
    var b = form.querySelector('button[type="submit"]');
    if (!b.dataset.libelle) b.dataset.libelle = b.textContent;
    b.disabled = oui; b.textContent = oui ? libelle : b.dataset.libelle;
  }
  function appeler(corps, jeton) {
    var h = { "content-type": "application/json" }; if (jeton) h.authorization = "Bearer " + jeton;
    return fetch(API, { method: "POST", headers: h, body: JSON.stringify(corps) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; });
    });
  }
  var HORS_LIGNE = "Connexion impossible pour le moment. Vérifiez votre accès à Internet et réessayez.";

  // ---- Inscription ----
  fi.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = {}; Array.prototype.forEach.call(fi.querySelectorAll("input"), function (i) { v[i.name] = i.value; });
    var msg = $("i-msg");
    if (v.password !== v.password2) { message(msg, "Les deux mots de passe ne sont pas identiques."); marquer(fi, "password2"); return; }
    occupe(fi, true, "Envoi…"); message(msg, "");
    v.action = "inscription";
    appeler(v).then(function (r) {
      if (!r.ok) { message(msg, r.d.error || "Envoi impossible. Réessayez."); marquer(fi, r.d.champ); return; }
      fi.reset(); fi.hidden = true; envoye.hidden = false; $("cfg-envoye-msg").focus();
    }).catch(function () { message(msg, HORS_LIGNE); }).then(function () { occupe(fi, false); });
  });

  // ---- Connexion ----
  fc.addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("c-msg");
    occupe(fc, true, "Connexion…"); message(msg, "");
    appeler({ action: "connexion", login: $("c-login").value, password: $("c-password").value }).then(function (r) {
      if (!r.ok || !r.d.jeton) { message(msg, r.d.error || "Connexion impossible. Réessayez."); return; }
      $("c-password").value = "";
      var s = { jeton: r.d.jeton, societe: r.d.societe || "" }; ecrire(s); ouvrir(s);
    }).catch(function () { message(msg, HORS_LIGNE); }).then(function () { occupe(fc, false); });
  });

  // ---- Configurateur ----
  function hauteur() {
    try { var d = cadre.contentDocument; if (d && d.documentElement) cadre.style.height = Math.max(600, d.documentElement.scrollHeight + 4) + "px"; } catch (e) { /* hauteur par défaut */ }
  }
  function fermer(texte) {
    ecrire(null); cadre.removeAttribute("srcdoc"); espace.hidden = true; accueil.hidden = false; page.classList.remove("cfg-ouvert"); document.body.classList.remove("cfg-actif"); onglet(false);
    message($("c-msg"), texte || "");
  }
  function ouvrir(s) {
    fetch(API + "?page=1", { headers: { authorization: "Bearer " + s.jeton }, cache: "no-store" }).then(function (r) {
      if (!r.ok) { fermer("Votre session a expiré. Reconnectez-vous."); return null; }
      return r.text();
    }).then(function (html) {
      if (!html) return;
      $("cfg-qui").textContent = s.societe ? "Espace client — " + s.societe : "Espace client";
      accueil.hidden = true; espace.hidden = false; page.classList.add("cfg-ouvert"); document.body.classList.add("cfg-actif"); window.scrollTo(0, 0);
      cadre.srcdoc = html;
    }).catch(function () { fermer(HORS_LIGNE); });
  }
  cadre.addEventListener("load", function () {
    hauteur();
    try { new ResizeObserver(hauteur).observe(cadre.contentDocument.documentElement); } catch (e) { setInterval(hauteur, 1500); }
  });
  $("cfg-sortir").addEventListener("click", function () {
    var s = lire(); if (s) appeler({ action: "deconnexion" }, s.jeton).catch(function () { /* la session expire seule */ });
    fermer("");
  });

  var deja = lire(); if (deja && deja.jeton) ouvrir(deja);
})();
