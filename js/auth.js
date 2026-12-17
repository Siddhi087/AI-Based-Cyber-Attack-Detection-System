(() => {
  const USER_STORAGE_KEY = "netguard-demo-users";
  const SESSION_STORAGE_KEY = "netguard-demo-session";
  const REMEMBER_PREFERENCE_KEY = "netguard-demo-remember";
  const RESULTS_STORAGE_KEY = "netguard-demo-results";
  const RESULTS_SOURCE_KEY = "netguard-demo-results-source";
  const ADMIN_ROLE = "Organization Admin";
  const ANALYST_ROLE = "Security Analyst";
  const ADMIN_ONLY_PAGES = ["user-management", "network-management"];
  const PAGE_FILES = {
    dashboard: "index.html",
    upload: "csv-detection.html",
    results: "results.html",
    model: "model-info.html",
    monitoring: "live-monitoring.html",
    about: "about.html",
    "user-management": "user-management.html",
    "network-management": "network-management.html",
    profile: "profile.html",
    settings: "settings.html"
  };
  const PROTECTED_PAGES = [
    "dashboard", "upload", "results", "model", "monitoring", "about",
    "user-management", "network-management", "profile", "settings"
  ];

  const initialDemoUser = {
    id: "demo-organization-admin",
    name: "Demo Organization Admin",
    email: "admin@netguard.demo",
    password: "DemoAdmin123!",
    role: ADMIN_ROLE,
    organizationId: "netguard-demo-organization",
    organizationName: "NetGuard Demonstration Organization",
    active: true
  };

  function loadUsers() {
    const storedUsers = localStorage.getItem(USER_STORAGE_KEY);
    if (!storedUsers) {
      const users = [initialDemoUser];
      saveUsers(users);
      return users;
    }

    const users = JSON.parse(storedUsers);
    if (!Array.isArray(users)) throw new Error("Demo account data is not a valid list.");
    return users;
  }

  function saveUsers(users) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(users));
  }

  function clearDemoSession() {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(RESULTS_STORAGE_KEY);
    sessionStorage.removeItem(RESULTS_SOURCE_KEY);
  }

  function getCurrentUser() {
    const sessionText = sessionStorage.getItem(SESSION_STORAGE_KEY)
      || localStorage.getItem(SESSION_STORAGE_KEY);
    if (!sessionText) return null;

    const session = JSON.parse(sessionText);
    const users = loadUsers();
    const user = users.find((item) =>
      item.id === session.userId
      && item.organizationId === session.organizationId
      && item.active === true
      && (item.role === ADMIN_ROLE || item.role === ANALYST_ROLE)
    );

    if (!user) {
      clearDemoSession();
      return null;
    }
    return user;
  }

  function prepareProtectedPage(page) {
    if (!PROTECTED_PAGES.includes(page)) return null;

    let user;
    try {
      user = getCurrentUser();
    } catch (error) {
      window.location.replace("login.html?storage=unavailable");
      return null;
    }

    if (!user) {
      const next = PAGE_FILES[page];
      window.location.replace(`login.html?next=${encodeURIComponent(next)}`);
      return null;
    }

    if (ADMIN_ONLY_PAGES.includes(page) && user.role !== ADMIN_ROLE) {
      window.location.replace("index.html?access=denied");
      return null;
    }

    addRoleNavigation(user);
    addAccountMenu(user);
    if (page === "dashboard") renderDashboardIdentity(user);
    return user;
  }

  function addRoleNavigation(user) {
    const navigation = document.querySelector(".sidebar nav");
    if (!navigation || user.role !== ADMIN_ROLE) return;

    const links = [
      { page: "user-management", href: "user-management.html", label: "User Management" },
      { page: "network-management", href: "network-management.html", label: "Network Management" }
    ];
    links.forEach((item) => {
      if (navigation.querySelector(`[data-page-link="${item.page}"]`)) return;
      const link = document.createElement("a");
      link.className = "nav-link";
      link.dataset.pageLink = item.page;
      link.href = item.href;
      link.textContent = item.label;
      navigation.appendChild(link);
    });
  }

  function addAccountMenu(user) {
    const topbar = document.querySelector(".topbar");
    if (!topbar || topbar.querySelector(".account-menu")) return;

    const accountMenu = document.createElement("div");
    accountMenu.className = "account-menu";

    const trigger = document.createElement("button");
    trigger.className = "account-trigger";
    trigger.type = "button";
    trigger.setAttribute("aria-haspopup", "true");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", `Account menu for ${user.name}`);

    const avatar = document.createElement("span");
    avatar.className = "account-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

    const identity = document.createElement("span");
    identity.className = "account-identity";
    const userName = document.createElement("strong");
    userName.textContent = user.name;
    const userRole = document.createElement("small");
    userRole.textContent = user.role;
    identity.append(userName, userRole);

    const caret = document.createElement("span");
    caret.className = "account-caret";
    caret.setAttribute("aria-hidden", "true");
    caret.textContent = "▾";
    trigger.append(avatar, identity, caret);

    const menu = document.createElement("div");
    menu.className = "account-dropdown";
    menu.hidden = true;
    menu.setAttribute("aria-label", "Account options");
    menu.append(
      createMenuLink("My Profile", "profile.html"),
      createMenuLink("Settings", "settings.html")
    );

    const logout = document.createElement("button");
    logout.className = "account-logout";
    logout.type = "button";
    logout.textContent = "Logout";
    logout.addEventListener("click", () => {
      clearDemoSession();
      window.location.assign("login.html");
    });
    menu.appendChild(logout);
    accountMenu.append(trigger, menu);
    topbar.appendChild(accountMenu);

    trigger.addEventListener("click", () => {
      const isExpanded = trigger.getAttribute("aria-expanded") === "true";
      trigger.setAttribute("aria-expanded", String(!isExpanded));
      menu.hidden = isExpanded;
    });
    document.addEventListener("click", (event) => {
      if (!accountMenu.contains(event.target)) {
        trigger.setAttribute("aria-expanded", "false");
        menu.hidden = true;
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        trigger.setAttribute("aria-expanded", "false");
        menu.hidden = true;
        trigger.focus();
      }
    });
  }

  function createMenuLink(label, href) {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    return link;
  }

  function renderDashboardIdentity(user) {
    const identity = document.getElementById("dashboardIdentity");
    if (identity) identity.textContent = `Signed in as ${user.name} · ${user.role}`;

    const accessDenied = document.getElementById("accessDeniedNotice");
    if (accessDenied && new URLSearchParams(window.location.search).get("access") === "denied") {
      accessDenied.hidden = false;
    }
  }

  function initializeLoginPage() {
    const form = document.getElementById("loginForm");
    const dialog = document.getElementById("loginDialog");
    const openButton = document.getElementById("openLogin");
    const closeButton = document.getElementById("closeLogin");
    const emailInput = document.getElementById("loginEmail");
    const passwordInput = document.getElementById("loginPassword");
    const rememberCheckbox = document.getElementById("rememberMe");
    const errorMessage = document.getElementById("loginError");
    const togglePassword = document.getElementById("togglePassword");

    function openLoginDialog() {
      if (!dialog.open) dialog.showModal();
    }

    openButton.addEventListener("click", openLoginDialog);
    closeButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });

    try {
      if (getCurrentUser()) {
        window.location.replace("index.html");
        return;
      }
      rememberCheckbox.checked = localStorage.getItem(REMEMBER_PREFERENCE_KEY) === "true";
      const params = new URLSearchParams(window.location.search);
      if (params.get("storage") === "unavailable") {
        errorMessage.textContent = "Browser storage is unavailable. Use a local web server and enable browser storage to continue.";
      }
      if (params.has("next") || params.has("storage")) openLoginDialog();
    } catch (error) {
      errorMessage.textContent = `Could not load demo accounts from browser storage: ${error.message}`;
      openLoginDialog();
    }

    togglePassword.addEventListener("click", () => {
      const showPassword = passwordInput.type === "password";
      passwordInput.type = showPassword ? "text" : "password";
      togglePassword.textContent = showPassword ? "Hide" : "Show";
      togglePassword.setAttribute("aria-pressed", String(showPassword));
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      errorMessage.textContent = "";

      try {
        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const user = loadUsers().find((item) =>
          item.email.toLowerCase() === email && item.password === password && item.active === true
        );
        if (!user) {
          errorMessage.textContent = "Email or password is incorrect, or this account is inactive.";
          return;
        }

        clearDemoSession();
        const session = JSON.stringify({ userId: user.id, organizationId: user.organizationId });
        if (rememberCheckbox.checked) {
          localStorage.setItem(SESSION_STORAGE_KEY, session);
          localStorage.setItem(REMEMBER_PREFERENCE_KEY, "true");
        } else {
          sessionStorage.setItem(SESSION_STORAGE_KEY, session);
          localStorage.setItem(REMEMBER_PREFERENCE_KEY, "false");
        }

        window.location.assign(getSafeDestination(user.role));
      } catch (error) {
        errorMessage.textContent = `Could not complete demo sign-in: ${error.message}`;
      }
    });
  }

  function getSafeDestination(role) {
    const requestedPage = new URLSearchParams(window.location.search).get("next");
    const allowedPages = PROTECTED_PAGES.filter((page) =>
      role === ADMIN_ROLE || !ADMIN_ONLY_PAGES.includes(page)
    );
    const destination = `${requestedPage || ""}`.split(/[?#]/)[0].split(/[\\/]/).pop();
    return allowedPages.some((page) => PAGE_FILES[page] === destination)
      ? destination
      : "index.html";
  }

  function initializeForgotPasswordPage() {
    const form = document.getElementById("forgotPasswordForm");
    const message = document.getElementById("forgotPasswordMessage");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      message.textContent = "Password recovery is a frontend demonstration only. No email was sent. Contact your Organization Admin or system operator to reset your access.";
    });
  }

  function createId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  window.NidsAuth = {
    adminRole: ADMIN_ROLE,
    analystRole: ANALYST_ROLE,
    clearDemoSession,
    createId,
    getCurrentUser,
    loadUsers,
    prepareProtectedPage,
    saveUsers,
    initializeLoginPage,
    initializeForgotPasswordPage
  };
})();
