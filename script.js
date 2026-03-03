(() => {
  "use strict";

  const STORAGE = {
    users: "novaboard_users",
    currentUser: "currentUser",
    theme: "novaboard_theme"
  };

  const TIMER_SECONDS = {
    work: 25 * 60,
    break: 5 * 60
  };

  const state = {
    authMode: "login",
    currentPage: "dashboard",
    taskFilter: "all",
    noteQuery: "",
    users: [],
    currentUser: null,
    resetUser: null,
    timer: {
      mode: "work",
      running: false,
      left: TIMER_SECONDS.work,
      intervalId: null
    },
    completionCelebrated: false
  };

  const el = {};

  function init() {
    cacheElements();
    hydrate();
    bindEvents();
    applyTheme();
    if (state.currentUser) {
      showApp();
      renderSkeletons();
      window.setTimeout(renderAll, 360);
    } else {
      showAuth();
    }
  }

  function cacheElements() {
    const $ = (selector) => document.querySelector(selector);
    const $$ = (selector) => [...document.querySelectorAll(selector)];

    Object.assign(el, {
      body: document.body,

      authView: $("#authView"),
      authForm: $("#authForm"),
      authToggle: $("#authToggle"),
      authSubmitBtn: $("#authSubmitBtn"),
      authError: $("#authError"),
      authEmail: $("#authEmail"),
      authPassword: $("#authPassword"),
      forgotPasswordLink: $("#forgotPasswordLink"),
      forgotModal: $("#forgotModal"),
      forgotForm: $("#forgotForm"),
      forgotEmail: $("#forgotEmail"),
      forgotError: $("#forgotError"),
      resetPasswordForm: $("#resetPasswordForm"),
      resetNewPassword: $("#resetNewPassword"),
      resetConfirmPassword: $("#resetConfirmPassword"),
      resetError: $("#resetError"),
      resetSuccess: $("#resetSuccess"),
      modalClose: $("#modalClose"),

      appView: $("#appView"),
      userEmailLabel: $("#userEmailLabel"),
      logoutBtn: $("#logoutBtn"),

      themeToggle: $("#themeToggle"),
      themeLabel: $("#themeLabel"),

      nav: $("#nav"),
      navItems: $$(".nav-item"),
      activeIndicator: $("#activeIndicator"),
      pages: $$(".page"),
      pageTitle: $("#pageTitle"),
      pageSubtitle: $("#pageSubtitle"),

      statTotal: $("#statTotal"),
      statCompleted: $("#statCompleted"),
      statStreak: $("#statStreak"),
      streakCard: $("#streakCard"),
      completionPercent: $("#completionPercent"),
      ringProgress: $(".ring-progress"),

      noteForm: $("#noteForm"),
      noteTitle: $("#noteTitle"),
      noteContent: $("#noteContent"),
      noteSearch: $("#noteSearch"),
      notesList: $("#notesList"),

      taskForm: $("#taskForm"),
      taskText: $("#taskText"),
      taskPriority: $("#taskPriority"),
      taskDue: $("#taskDue"),
      taskList: $("#taskList"),
      taskFilters: $("#taskFilters"),

      focusTodayList: $("#focusTodayList"),
      timerWrap: $("#timerWrap"),
      timerValue: $("#timerValue"),
      timerModeLabel: $("#timerModeLabel"),
      timerProgress: $(".timer-progress"),
      timerStart: $("#timerStart"),
      timerPause: $("#timerPause"),
      timerReset: $("#timerReset"),

      confettiLayer: $("#confettiLayer")
    });
  }

  function hydrate() {
    state.users = readJSON(STORAGE.users, []);

    const theme = localStorage.getItem(STORAGE.theme);
    if (theme === "light") {
      document.body.classList.add("light");
    }

    const currentUserId = localStorage.getItem(STORAGE.currentUser);
    if (currentUserId) {
      state.currentUser = state.users.find((user) => user.id === currentUserId) || null;
    }
  }

  function bindEvents() {
    el.authToggle.addEventListener("click", onAuthToggleClick);
    el.authForm.addEventListener("submit", onAuthSubmit);
    el.forgotPasswordLink.addEventListener("click", onForgotPasswordClick);
    el.forgotForm.addEventListener("submit", onForgotFormSubmit);
    el.resetPasswordForm.addEventListener("submit", onResetPasswordSubmit);
    el.modalClose.addEventListener("click", closeForgotModal);
    el.forgotModal.addEventListener("click", onModalOverlayClick);

    el.themeToggle.addEventListener("click", toggleTheme);
    el.logoutBtn.addEventListener("click", onLogout);

    el.nav.addEventListener("click", onNavClick);
    el.noteForm.addEventListener("submit", onAddNote);
    el.noteSearch.addEventListener("input", onNoteSearch);
    el.notesList.addEventListener("click", onNotesListClick);

    el.taskForm.addEventListener("submit", onAddTask);
    el.taskFilters.addEventListener("click", onTaskFilterClick);
    el.taskList.addEventListener("click", onTaskListClick);
    el.taskList.addEventListener("change", onTaskListChange);

    el.taskList.addEventListener("dragstart", onTaskDragStart);
    el.taskList.addEventListener("dragover", onTaskDragOver);
    el.taskList.addEventListener("drop", onTaskDrop);
    el.taskList.addEventListener("dragend", onTaskDragEnd);

    el.timerStart.addEventListener("click", startTimer);
    el.timerPause.addEventListener("click", pauseTimer);
    el.timerReset.addEventListener("click", resetTimer);

    document.addEventListener("keydown", onGlobalKeydown);
  }

  function onGlobalKeydown(event) {
    if (!state.currentUser) {
      return;
    }

    const isModifierEnter = (event.ctrlKey || event.metaKey) && event.key === "Enter";
    const inTypingField = isTypingField(event.target);

    if (isModifierEnter && state.currentPage === "notes") {
      event.preventDefault();
      el.noteForm.requestSubmit();
      return;
    }

    if (isModifierEnter && state.currentPage === "tasks") {
      event.preventDefault();
      el.taskForm.requestSubmit();
      return;
    }

    if (state.currentPage !== "focus" || inTypingField) {
      return;
    }

    if (event.code === "Space") {
      event.preventDefault();
      if (state.timer.running) {
        pauseTimer();
      } else {
        startTimer();
      }
      return;
    }

    if (event.key.toLowerCase() === "r") {
      event.preventDefault();
      resetTimer();
    }
  }

  function isTypingField(target) {
    if (!(target instanceof HTMLElement)) {
      return false;
    }

    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
  }

  function onAuthToggleClick(event) {
    const button = event.target.closest(".mode-btn");
    if (!button) {
      return;
    }

    state.authMode = button.dataset.mode;
    [...el.authToggle.querySelectorAll(".mode-btn")].forEach((item) => {
      item.classList.toggle("active", item === button);
    });
    el.authSubmitBtn.textContent = state.authMode === "login" ? "Login" : "Create Account";
    clearAuthError();
    el.authForm.reset();
  }

  function onAuthSubmit(event) {
    event.preventDefault();

    const email = el.authEmail.value.trim().toLowerCase();
    const password = el.authPassword.value.trim();

    if (!email || !password) {
      return showAuthError("Please fill in all fields.");
    }

    if (!isValidEmail(email)) {
      return showAuthError("Please enter a valid email.");
    }

    if (password.length < 6) {
      return showAuthError("Password must be at least 6 characters.");
    }

    if (state.authMode === "signup") {
      const exists = state.users.some((user) => user.email === email);
      if (exists) {
        return showAuthError("Email already exists.");
      }

      const user = {
        id: crypto.randomUUID(),
        email,
        password,
        notes: [],
        tasks: [],
        streak: 0,
        lastCompletionDate: ""
      };

      state.users.push(user);
      persistUsers();
      state.currentUser = user;
      localStorage.setItem(STORAGE.currentUser, user.id);
      showApp();
      renderAll();
      return;
    }

    const user = state.users.find((item) => item.email === email && item.password === password);
    if (!user) {
      return showAuthError("Invalid email or password.");
    }

    state.currentUser = user;
    localStorage.setItem(STORAGE.currentUser, user.id);
    showApp();
    renderAll();
  }

  function onLogout() {
    if (!confirm("Logout from NovaBoard?")) {
      return;
    }

    pauseTimer();
    state.currentUser = null;
    state.currentPage = "dashboard";
    localStorage.removeItem(STORAGE.currentUser);
    showAuth();
  }

  function showAuth() {
    el.appView.classList.add("hidden");
    el.authView.classList.remove("hidden");
    el.body.classList.remove("focus-minimal");
  }

  function onForgotPasswordClick(event) {
    event.preventDefault();
    el.forgotModal.classList.remove("hidden");
    el.forgotEmail.focus();
  }

  function closeForgotModal() {
    el.forgotModal.classList.add("hidden");
    el.forgotForm.classList.remove("hidden");
    el.resetPasswordForm.classList.add("hidden");
    el.forgotForm.reset();
    el.resetPasswordForm.reset();
    clearForgotError();
  }

  function onModalOverlayClick(event) {
    if (event.target === el.forgotModal) {
      closeForgotModal();
    }
  }

  function onForgotFormSubmit(event) {
    event.preventDefault();

    const email = el.forgotEmail.value.trim().toLowerCase();

    if (!email) {
      return showForgotError("Please enter your email.");
    }

    if (!isValidEmail(email)) {
      return showForgotError("Please enter a valid email.");
    }

    const user = state.users.find((u) => u.email === email);
    if (!user) {
      return showForgotError("No account found with this email.");
    }

    // Store the user being reset for the password reset form
    state.resetUser = user;

    // Show the password reset form
    el.forgotForm.classList.add("hidden");
    el.resetPasswordForm.classList.remove("hidden");
    el.resetSuccess.textContent = `Account found: ${email}. Enter a new password below.`;
    el.resetNewPassword.focus();
  }

  function onResetPasswordSubmit(event) {
    event.preventDefault();

    const newPassword = el.resetNewPassword.value.trim();
    const confirmPassword = el.resetConfirmPassword.value.trim();

    clearResetError();

    if (!newPassword || !confirmPassword) {
      return showResetError("Please fill in all fields.");
    }

    if (newPassword.length < 6) {
      return showResetError("Password must be at least 6 characters.");
    }

    if (newPassword !== confirmPassword) {
      return showResetError("Passwords do not match.");
    }

    // Update user password
    state.resetUser.password = newPassword;
    persistUsers();

    // Show success and close modal
    el.resetSuccess.textContent = "✓ Password updated successfully! You can now login with your new password.";
    window.setTimeout(() => {
      closeForgotModal();
    }, 2000);
  }

  function showForgotError(message) {
    el.forgotError.textContent = message;
    el.forgotError.classList.add("show");
  }

  function clearForgotError() {
    el.forgotError.textContent = "";
    el.forgotError.classList.remove("show");
  }

  function showResetError(message) {
    el.resetError.textContent = message;
    el.resetError.classList.add("show");
  }

  function clearResetError() {
    el.resetError.textContent = "";
    el.resetError.classList.remove("show");
  }

  function showApp() {
    el.authView.classList.add("hidden");
    el.appView.classList.remove("hidden");
    el.userEmailLabel.textContent = state.currentUser.email;
    updateActiveIndicator();
  }

  function onNavClick(event) {
    const button = event.target.closest(".nav-item");
    if (!button) {
      return;
    }

    state.currentPage = button.dataset.page;
    el.navItems.forEach((item) => item.classList.toggle("active", item === button));
    switchPage(state.currentPage);
    updateActiveIndicator();
  }

  function switchPage(page) {
    const map = {
      dashboard: ["Dashboard", "Your daily command center."],
      notes: ["Notes", "Capture ideas with clarity."],
      tasks: ["Tasks", "Plan with precision."],
      focus: ["Focus Mode", "Single-task execution."]
    };

    el.pages.forEach((section) => section.classList.toggle("active", section.id === `page-${page}`));
    el.pageTitle.textContent = map[page][0];
    el.pageSubtitle.textContent = map[page][1];
    el.body.classList.toggle("focus-minimal", page === "focus");

    if (page === "focus") {
      renderFocusTasks();
    }
  }

  function updateActiveIndicator() {
    const active = el.nav.querySelector(".nav-item.active");
    if (!active) {
      return;
    }
    el.activeIndicator.style.transform = `translateY(${active.offsetTop}px)`;
  }

  function toggleTheme() {
    el.body.classList.toggle("light");
    const theme = el.body.classList.contains("light") ? "light" : "dark";
    localStorage.setItem(STORAGE.theme, theme);
    applyTheme();
  }

  function applyTheme() {
    const light = el.body.classList.contains("light");
    el.themeLabel.textContent = light ? "Dark mode" : "Light mode";
  }

  function onAddNote(event) {
    event.preventDefault();
    const title = el.noteTitle.value.trim();
    const content = el.noteContent.value.trim();
    if (!title || !content) {
      return;
    }

    state.currentUser.notes.unshift({
      id: crypto.randomUUID(),
      title,
      content,
      pinned: false,
      updatedAt: Date.now()
    });

    persistCurrentUser();
    el.noteForm.reset();
    renderNotes();
  }

  function onNoteSearch(event) {
    state.noteQuery = event.target.value.trim().toLowerCase();
    renderNotes();
  }

  function onNotesListClick(event) {
    const btn = event.target.closest("button[data-action]");
    if (!btn) {
      return;
    }
    const card = event.target.closest(".note-card");
    if (!card) {
      return;
    }

    const note = state.currentUser.notes.find((item) => item.id === card.dataset.id);
    if (!note) {
      return;
    }

    const action = btn.dataset.action;

    if (action === "delete") {
      if (!confirm("Delete this note?")) {
        return;
      }
      card.classList.add("fade-out");
      window.setTimeout(() => {
        state.currentUser.notes = state.currentUser.notes.filter((item) => item.id !== note.id);
        persistCurrentUser();
        renderNotes();
      }, 180);
      return;
    }

    if (action === "pin") {
      note.pinned = !note.pinned;
      note.updatedAt = Date.now();
      persistCurrentUser();
      renderNotes();
      return;
    }

    if (action === "edit") {
      card.innerHTML = `
        <input data-edit="title" maxlength="80" value="${escapeHtml(note.title)}" />
        <textarea data-edit="content" rows="4" maxlength="800">${escapeHtml(note.content)}</textarea>
        <div class="note-actions">
          <button data-action="save">Save</button>
          <button data-action="cancel">Cancel</button>
        </div>
      `;
      return;
    }

    if (action === "save") {
      const title = card.querySelector("[data-edit='title']").value.trim();
      const content = card.querySelector("[data-edit='content']").value.trim();
      if (!title || !content) {
        return;
      }
      note.title = title;
      note.content = content;
      note.updatedAt = Date.now();
      persistCurrentUser();
      renderNotes();
      return;
    }

    if (action === "cancel") {
      renderNotes();
    }
  }

  function renderNotes() {
    const notes = [...state.currentUser.notes]
      .sort((a, b) => {
        if (a.pinned !== b.pinned) {
          return a.pinned ? -1 : 1;
        }
        return b.updatedAt - a.updatedAt;
      })
      .filter((note) => {
        if (!state.noteQuery) {
          return true;
        }
        const query = state.noteQuery;
        return note.title.toLowerCase().includes(query) || note.content.toLowerCase().includes(query);
      });

    if (!notes.length) {
      el.notesList.innerHTML = `<div class="empty">No notes yet.</div>`;
      return;
    }

    el.notesList.innerHTML = notes
      .map((note) => {
        return `
          <article class="note-card" data-id="${note.id}">
            ${note.pinned ? `<span class="pin-badge">📌</span>` : ""}
            <h4>${escapeHtml(note.title)}</h4>
            <p>${escapeHtml(note.content)}</p>
            <div class="note-actions">
              <button data-action="pin">${note.pinned ? "Unpin" : "Pin"}</button>
              <button data-action="edit">Edit</button>
              <button data-action="delete">Delete</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function onAddTask(event) {
    event.preventDefault();
    const text = el.taskText.value.trim();
    const priority = el.taskPriority.value;
    const dueDate = el.taskDue.value;
    if (!text || !dueDate) {
      return;
    }

    state.currentUser.tasks.push({
      id: crypto.randomUUID(),
      text,
      priority,
      dueDate,
      completed: false,
      order: state.currentUser.tasks.length
    });

    persistCurrentUser();
    el.taskForm.reset();
    el.taskPriority.value = "medium";
    renderTaskViews();
    updateDashboard();
  }

  function onTaskFilterClick(event) {
    const button = event.target.closest(".filter");
    if (!button) {
      return;
    }
    state.taskFilter = button.dataset.filter;
    [...el.taskFilters.querySelectorAll(".filter")].forEach((item) => item.classList.toggle("active", item === button));
    renderTasks();
  }

  function onTaskListClick(event) {
    const deleteBtn = event.target.closest(".delete-btn");
    if (!deleteBtn) {
      return;
    }
    const li = event.target.closest(".task-item");
    if (!li) {
      return;
    }

    if (!confirm("Delete this task?")) {
      return;
    }

    li.classList.add("fade-out");
    window.setTimeout(() => {
      state.currentUser.tasks = state.currentUser.tasks.filter((task) => task.id !== li.dataset.id);
      normalizeTaskOrder();
      persistCurrentUser();
      renderTaskViews();
      updateDashboard();
    }, 180);
  }

  function onTaskListChange(event) {
    const checkbox = event.target.closest(".task-check");
    if (!checkbox) {
      return;
    }
    const li = event.target.closest(".task-item");
    const task = state.currentUser.tasks.find((item) => item.id === li.dataset.id);
    if (!task) {
      return;
    }

    task.completed = checkbox.checked;
    persistCurrentUser();
    handleCompletionEvents();
    renderTaskViews();
    updateDashboard();
  }

  function getSortedTasks() {
    return [...state.currentUser.tasks].sort((a, b) => a.order - b.order);
  }

  function getFilteredTasks() {
    const tasks = getSortedTasks();
    const today = getTodayISO();

    if (state.taskFilter === "completed") {
      return tasks.filter((task) => task.completed);
    }
    if (state.taskFilter === "pending") {
      return tasks.filter((task) => !task.completed);
    }
    if (state.taskFilter === "today") {
      return tasks.filter((task) => task.dueDate === today);
    }
    return tasks;
  }

  function renderTasks() {
    const tasks = getFilteredTasks();
    const today = getTodayISO();

    if (!tasks.length) {
      el.taskList.innerHTML = `<li class="empty">No tasks in this filter.</li>`;
      return;
    }

    el.taskList.innerHTML = tasks
      .map((task) => {
        const overdue = !task.completed && task.dueDate < today;
        return `
          <li class="task-item ${task.completed ? "done" : ""} ${overdue ? "overdue" : ""}" data-id="${task.id}" draggable="true">
            <input class="task-check" type="checkbox" ${task.completed ? "checked" : ""} />
            <div class="task-main">
              <div class="task-title">${escapeHtml(task.text)}</div>
              <div class="task-meta">Due ${formatDate(task.dueDate)}</div>
            </div>
            <span class="badge ${task.priority}">${task.priority}</span>
            <button type="button" class="delete-btn">✕</button>
          </li>
        `;
      })
      .join("");
  }

  function renderFocusTasks() {
    const today = getTodayISO();
    const tasks = getSortedTasks().filter((task) => task.dueDate === today);

    if (!tasks.length) {
      el.focusTodayList.innerHTML = `<li class="empty">No tasks due today.</li>`;
      return;
    }

    el.focusTodayList.innerHTML = tasks
      .map((task) => `<li>${task.completed ? "✓" : "○"} ${escapeHtml(task.text)}</li>`)
      .join("");
  }

  function renderTaskViews() {
    renderTasks();
    renderFocusTasks();
  }

  function onTaskDragStart(event) {
    const item = event.target.closest(".task-item");
    if (!item) {
      return;
    }
    item.classList.add("dragging");
    event.dataTransfer.setData("text/plain", item.dataset.id);
  }

  function onTaskDragOver(event) {
    event.preventDefault();
    const dragging = el.taskList.querySelector(".task-item.dragging");
    const overItem = event.target.closest(".task-item");
    if (!dragging || !overItem || dragging === overItem) {
      return;
    }

    const box = overItem.getBoundingClientRect();
    const after = event.clientY > box.top + box.height / 2;
    if (after) {
      overItem.after(dragging);
    } else {
      overItem.before(dragging);
    }
  }

  function onTaskDrop(event) {
    event.preventDefault();
    const orderedIds = [...el.taskList.querySelectorAll(".task-item")].map((item) => item.dataset.id);
    const all = getSortedTasks();
    const set = new Set(orderedIds);
    const visible = orderedIds.map((id) => all.find((task) => task.id === id)).filter(Boolean);
    const hidden = all.filter((task) => !set.has(task.id));
    const merged = [...visible, ...hidden];
    merged.forEach((task, index) => {
      task.order = index;
    });
    state.currentUser.tasks = merged;
    persistCurrentUser();
    renderTaskViews();
  }

  function onTaskDragEnd() {
    el.taskList.querySelectorAll(".task-item").forEach((item) => item.classList.remove("dragging"));
  }

  function normalizeTaskOrder() {
    state.currentUser.tasks = getSortedTasks().map((task, index) => ({ ...task, order: index }));
  }

  function updateDashboard() {
    const tasks = state.currentUser.tasks;
    const total = tasks.length;
    const completed = tasks.filter((task) => task.completed).length;
    const percent = total ? Math.round((completed / total) * 100) : 0;

    el.statTotal.textContent = String(total);
    el.statCompleted.textContent = String(completed);
    el.statStreak.textContent = String(state.currentUser.streak || 0);
    el.completionPercent.textContent = `${percent}%`;

    const circumference = 2 * Math.PI * 70;
    const offset = circumference * (1 - percent / 100);
    el.ringProgress.style.strokeDashoffset = String(offset);
  }

  function handleCompletionEvents() {
    const tasks = state.currentUser.tasks;
    const total = tasks.length;
    const completed = tasks.filter((task) => task.completed).length;
    const allDone = total > 0 && total === completed;

    if (allDone && !state.completionCelebrated) {
      runConfetti();
      state.completionCelebrated = true;
      updateStreak();
    } else if (!allDone) {
      state.completionCelebrated = false;
    }
  }

  function updateStreak() {
    const today = getTodayISO();
    const yesterday = getOffsetISO(-1);
    const last = state.currentUser.lastCompletionDate || "";

    if (last === today) {
      return;
    }

    if (last === yesterday) {
      state.currentUser.streak = (state.currentUser.streak || 0) + 1;
    } else {
      state.currentUser.streak = 1;
    }

    state.currentUser.lastCompletionDate = today;
    persistCurrentUser();

    el.streakCard.classList.add("streak-glow");
    window.setTimeout(() => el.streakCard.classList.remove("streak-glow"), 900);
  }

  function startTimer() {
    if (state.timer.running) {
      return;
    }

    state.timer.running = true;
    el.timerWrap.classList.add("running");
    state.timer.intervalId = window.setInterval(() => {
      state.timer.left -= 1;
      if (state.timer.left <= 0) {
        state.timer.left = 0;
        pauseTimer();
        runConfetti();
        state.timer.mode = state.timer.mode === "work" ? "break" : "work";
        state.timer.left = state.timer.mode === "work" ? TIMER_SECONDS.work : TIMER_SECONDS.break;
      }
      renderTimer();
    }, 1000);
  }

  function pauseTimer() {
    state.timer.running = false;
    el.timerWrap.classList.remove("running");
    if (state.timer.intervalId) {
      window.clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
  }

  function resetTimer() {
    pauseTimer();
    state.timer.mode = "work";
    state.timer.left = TIMER_SECONDS.work;
    renderTimer();
  }

  function renderTimer() {
    const left = state.timer.left;
    const minutes = String(Math.floor(left / 60)).padStart(2, "0");
    const seconds = String(left % 60).padStart(2, "0");
    el.timerValue.textContent = `${minutes}:${seconds}`;
    el.timerModeLabel.textContent = state.timer.mode === "work" ? "Work" : "Break";

    const total = state.timer.mode === "work" ? TIMER_SECONDS.work : TIMER_SECONDS.break;
    const ratio = left / total;
    const circumference = 2 * Math.PI * 100;
    el.timerProgress.style.strokeDashoffset = String(circumference * (1 - ratio));
  }

  function runConfetti() {
    const colors = ["#4f8cff", "#8a63ff", "#51d7a6", "#ffd777"];
    for (let index = 0; index < 80; index += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDelay = `${Math.random() * 260}ms`;
      el.confettiLayer.appendChild(piece);
      window.setTimeout(() => piece.remove(), 1400);
    }
  }

  function renderSkeletons() {
    el.notesList.innerHTML = Array.from({ length: 3 })
      .map(() => `<div class="skeleton" style="height: 170px"></div>`)
      .join("");

    el.taskList.innerHTML = Array.from({ length: 4 })
      .map(() => `<li class="skeleton" style="height: 56px"></li>`)
      .join("");
  }

  function renderAll() {
    switchPage(state.currentPage);
    renderNotes();
    renderTaskViews();
    updateDashboard();
    renderTimer();
    updateActiveIndicator();
  }

  function persistUsers() {
    localStorage.setItem(STORAGE.users, JSON.stringify(state.users));
  }

  function persistCurrentUser() {
    const index = state.users.findIndex((user) => user.id === state.currentUser.id);
    if (index >= 0) {
      state.users[index] = state.currentUser;
      persistUsers();
    }
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function showAuthError(message) {
    el.authError.textContent = message;
    el.authError.classList.add("show");
  }

  function clearAuthError() {
    el.authError.textContent = "";
    el.authError.classList.remove("show");
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function getTodayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function getOffsetISO(delta) {
    const date = new Date();
    date.setDate(date.getDate() + delta);
    return date.toISOString().slice(0, 10);
  }

  function formatDate(value) {
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function escapeHtml(value) {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  init();
})();