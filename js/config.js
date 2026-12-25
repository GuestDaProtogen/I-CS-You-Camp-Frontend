/* ==========================================================================
   Site settings: edit these before going live.
   ========================================================================== */

window.CAMP_CONFIG = {
  /* Backend base URL, e.g. "https://api.example.com" (no trailing slash).
     Leave it "" for DEMO MODE: accounts, applications and the admin list are kept
     in this browser's localStorage, so every page can be tried without a server.
     The endpoints the pages call are listed in js/app.js (search for "API"). */
  apiBase: "",

  /* Google Identity Services: an OAuth 2.0 Client ID of type "Web application"
     from Google Cloud Console → APIs & Services → Credentials. Add the site's
     origin (e.g. https://camp.example.com and http://localhost:5500) to
     "Authorized JavaScript origins". Leave "" to show a demo sign-in form instead. */
  googleClientId: "",

  /* Dates (Thai time). Keep them in step with กำหนดการ on the home page. */
  registration:   { opens: "2027-01-03T00:00:00+07:00", closes: "2027-01-24T23:59:59+07:00" }, // PHASE 1
  announce:       "2027-02-11T00:00:00+07:00",                                                    // PHASE 2
  confirm:        { opens: "2027-02-11T00:00:00+07:00", closes: "2027-02-13T23:59:59+07:00" }, // PHASE 3
  reserveConfirm: { opens: "2027-02-14T00:00:00+07:00", closes: "2027-02-16T23:59:59+07:00" }, // PHASE 4
  camp:           { opens: "2027-02-20T00:00:00+07:00", closes: "2027-02-22T23:59:59+07:00" }, // PHASE 5

  /* Demo mode only: let the date checks pass so the forms can be tried at any time. */
  demoIgnoreDates: true
};
