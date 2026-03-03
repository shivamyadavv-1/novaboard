// ===== AUTH FUNCTIONS =====

// Redirect functions
function goToLogin() {
  window.location.href = "login.html";
}

function goToSignup() {
  window.location.href = "signup.html";
}

// Signup
function signup() {
  const email = document.getElementById("signup-email").value;
  const password = document.getElementById("signup-password").value;

  if (!email || !password) {
    alert("Fill all fields");
    return;
  }

  localStorage.setItem("userEmail", email);
  localStorage.setItem("userPassword", password);

  alert("Account created!");
  window.location.href = "login.html";
}

// Login
function login() {
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  const savedEmail = localStorage.getItem("userEmail");
  const savedPassword = localStorage.getItem("userPassword");

  if (email === savedEmail && password === savedPassword) {
    localStorage.setItem("loggedIn", "true");
    window.location.href = "dashboard.html";
  } else {
    alert("Invalid credentials");
  }
}

// Logout
function logout() {
  localStorage.removeItem("loggedIn");
  window.location.href = "index.html";
}

// ===== NOTES FUNCTIONS =====

function addNote() {
  const noteInput = document.getElementById("noteInput");
  const noteText = noteInput.value.trim();

  if (!noteText) {
    alert("Please write something!");
    return;
  }

  // Get existing notes
  let notes = JSON.parse(localStorage.getItem("notes")) || [];

  // Create note object
  const note = {
    id: Date.now(),
    text: noteText,
    date: new Date().toLocaleString()
  };

  notes.push(note);
  localStorage.setItem("notes", JSON.stringify(notes));

  noteInput.value = "";
  loadNotes();
}

function loadNotes() {
  const notes = JSON.parse(localStorage.getItem("notes")) || [];
  const notesContainer = document.getElementById("notesContainer");

  notesContainer.innerHTML = "";

  if (notes.length === 0) {
    notesContainer.innerHTML = '<p class="empty-message">No notes yet. Start writing!</p>';
    return;
  }

  notes.forEach(note => {
    const noteDiv = document.createElement("div");
    noteDiv.className = "note-item";
    noteDiv.innerHTML = `
      <div class="note-content">
        <p>${escapeHtml(note.text)}</p>
        <small>${note.date}</small>
      </div>
      <button class="delete-btn" onclick="deleteNote(${note.id})" title="Delete note">✕</button>
    `;
    notesContainer.appendChild(noteDiv);
  });
}

function deleteNote(id) {
  if (confirm("Delete this note?")) {
    let notes = JSON.parse(localStorage.getItem("notes")) || [];
    notes = notes.filter(note => note.id !== id);
    localStorage.setItem("notes", JSON.stringify(notes));
    loadNotes();
  }
}

function clearAllNotes() {
  if (confirm("Delete all notes? This cannot be undone.")) {
    localStorage.removeItem("notes");
    loadNotes();
  }
}

// ===== TODO FUNCTIONS =====

function addTodo() {
  const todoInput = document.getElementById("todoInput");
  const todoText = todoInput.value.trim();

  if (!todoText) {
    alert("Please enter a task!");
    return;
  }

  // Get existing todos
  let todos = JSON.parse(localStorage.getItem("todos")) || [];

  // Create todo object
  const todo = {
    id: Date.now(),
    text: todoText,
    completed: false,
    date: new Date().toLocaleString()
  };

  todos.push(todo);
  localStorage.setItem("todos", JSON.stringify(todos));

  todoInput.value = "";
  loadTodos();
}

function loadTodos() {
  const todos = JSON.parse(localStorage.getItem("todos")) || [];
  const todoList = document.getElementById("todoList");

  todoList.innerHTML = "";

  if (todos.length === 0) {
    todoList.innerHTML = '<li class="empty-message">No tasks yet. Add one to get started!</li>';
    updateTodoCount();
    return;
  }

  todos.forEach(todo => {
    const li = document.createElement("li");
    li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
    li.innerHTML = `
      <div class="todo-content">
        <input type="checkbox" ${todo.completed ? 'checked' : ''} onchange="toggleTodo(${todo.id})">
        <span>${escapeHtml(todo.text)}</span>
      </div>
      <button class="delete-btn" onclick="deleteTodo(${todo.id})" title="Delete task">✕</button>
    `;
    todoList.appendChild(li);
  });

  updateTodoCount();
}

function toggleTodo(id) {
  let todos = JSON.parse(localStorage.getItem("todos")) || [];
  const todo = todos.find(t => t.id === id);
  if (todo) {
    todo.completed = !todo.completed;
    localStorage.setItem("todos", JSON.stringify(todos));
    loadTodos();
  }
}

function deleteTodo(id) {
  if (confirm("Delete this task?")) {
    let todos = JSON.parse(localStorage.getItem("todos")) || [];
    todos = todos.filter(todo => todo.id !== id);
    localStorage.setItem("todos", JSON.stringify(todos));
    loadTodos();
  }
}

function clearCompletedTodos() {
  let todos = JSON.parse(localStorage.getItem("todos")) || [];
  const beforeCount = todos.length;
  todos = todos.filter(todo => !todo.completed);
  const deletedCount = beforeCount - todos.length;

  if (deletedCount > 0) {
    localStorage.setItem("todos", JSON.stringify(todos));
    loadTodos();
  } else {
    alert("No completed tasks to clear!");
  }
}

function updateTodoCount() {
  const todos = JSON.parse(localStorage.getItem("todos")) || [];
  const incompleteCount = todos.filter(t => !t.completed).length;
  document.getElementById("todoCount").textContent = incompleteCount + " task" + (incompleteCount !== 1 ? "s" : "");
}

// ===== UTILITY FUNCTIONS =====

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}